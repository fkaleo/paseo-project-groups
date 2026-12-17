const assert = require("node:assert/strict");
const { test } = require("node:test");
const React = require("react");
const { act, create } = require("react-test-renderer");
const { createLoader, makeHarness, ref, theme } = require("./helpers/loader.cjs");

const { PETS } = createLoader()("client/running-pets.ts");
function petsIn(root) {
  return root.findAllByType("Icon").flatMap(({ props }) => {
    const match = Object.keys(PETS).find((kind) => PETS[kind].svg === props.icon?.svg);
    return match ? [[match, props.size / 3]] : [];
  });
}

function mark(RunningSpinner, kind, size = 12, key = `${kind}-${size}`) {
  return React.createElement(RunningSpinner, { key, kind, size, color: theme.colors.accent });
}

test("on phones, every mark with the same motion shares one native loop", () => {
  const started = [];
  const stopped = [];
  // A fake Animated that records which clock each loop drives and what each mark interpolates.
  const load = createLoader({
    "react-native": {
      Platform: { OS: "ios" },
      Animated: {
        View: "AnimatedView",
        Value: class {
          interpolate(config) {
            return { clock: this, config };
          }
          setValue() {}
        },
        timing: (value, config) => ({ value, config }),
        loop: (timing) => ({
          start: () => started.push(timing),
          stop: () => stopped.push(timing),
        }),
      },
    },
    "client/web.ts": { animateOnWeb: () => assert.fail("Native marks should not use browser animations") },
  });
  const { RunningSpinner } = load("client/running-spinner.tsx");
  let renderer;
  const render = (kinds) =>
    act(() => {
      const list = kinds.map(([kind, size]) => mark(RunningSpinner, kind, size));
      if (renderer) renderer.update(list);
      else renderer = create(list);
    });
  render([["cat", 12], ["dog", 12], ["rabbit", 10], ["spinner", 12], ["rocket", 12], ["cat", 10]]);
  try {
    assert.deepEqual(petsIn(renderer.root), [["cat", 22], ["dog", 22], ["rabbit", 14], ["cat", 14]]);
    const drawings = renderer.root.findAll((node) => node.type === "Icon" && node.props.icon?.svg);
    assert.equal(drawings.length, 5);
    for (const node of drawings) {
      assert.equal(require("@getpaseo/plugin").findSvgIconProblem(node.props.icon.svg), null);
      assert.equal(node.props.color, theme.colors.accent);
    }
    // Constraining the moving layer to one cell clips every other frame in the host.
    for (const node of renderer.root.findAllByType("AnimatedView")) {
      const [pet] = petsIn(node);
      if (pet) {
        assert.equal(node.props.style[0].width, pet[1] * 3);
        assert.equal(node.props.style[0].height, pet[1] * 3);
      }
    }
    const moves = renderer.root.findAllByType("AnimatedView").map((node) => Object.assign({}, ...node.props.style[1].transform));
    const [cat, dog, rabbit, ring, rocket, smallCat] = moves;
    assert.equal(smallCat.translateX.clock, cat.translateX.clock, "one clock across row and badge sizes");
    for (const [pet, side] of [[cat, 22], [dog, 22], [rabbit, 14]]) {
      const xs = pet.translateX.config.outputRange;
      const ys = pet.translateY.config.outputRange;
      assert.equal(new Set(xs.map((x, i) => [x, ys[i]].join())).size, 8);
      assert.ok([...xs, ...ys].every((n) => n % side === 0), "the viewport aligns to a complete drawing");
      for (let i = 0; i < 16; i += 2) {
        assert.equal(xs[i], xs[i + 1]);
        assert.equal(ys[i], ys[i + 1]);
      }
    }
    assert.deepEqual([...ring.rotate.config.outputRange], ["0deg", "360deg"]);
    assert.ok(rocket.translateX.config.outputRange.some((x) => x > 0));
    assert.equal(started.length, 5, "one loop per distinct period");
    assert.ok(started.every(({ config }) => config.useNativeDriver && !config.isInteraction));
    render([["cat", 10]]);
    assert.equal(stopped.length, 4);
    render([]);
    assert.equal(stopped.length, 5);
  } finally {
    act(() => renderer.unmount());
  }
});

test("in a browser, animals jump with distinct rhythms and the rocket takes off with the browser's own animations", () => {
  const load = createLoader({
    "react-native": {
      Platform: { OS: "web" },
      Animated: {
        Value: class {
          interpolate() {}
        },
        loop: () => assert.fail("Web marks should not start an Animated loop"),
      },
    },
  });
  const { RunningSpinner } = load("client/running-spinner.tsx");
  const animations = [];
  const createNodeMock = () => ({
    animate(keyframes, options) {
      const animation = { keyframes, options, startTime: null, cancel() {} };
      animations.push(animation);
      return animation;
    },
  });
  let renderer;
  act(() => {
    renderer = create(["cat", "dog", "rabbit", "rocket"].map((kind) => mark(RunningSpinner, kind)), { createNodeMock });
  });
  try {
    for (const mark of renderer.root.findAllByType(RunningSpinner).slice(0, 3)) {
      const icon = mark.findByType("Icon");
      const layer = mark.findAllByType("View").at(-1);
      assert.equal(layer.props.style.width, icon.props.size, "web animation layer covers the entire sheet");
      assert.equal(layer.props.style.height, icon.props.size);
    }
    const [cat, dog, rabbit, rocket] = animations;
    for (const { keyframes } of animations) {
      assert.equal(keyframes[0].transform, keyframes.at(-1).transform, "no jump at the loop boundary");
      assert.equal(keyframes[0].offset, 0);
      assert.equal(keyframes.at(-1).offset, 1);
      assert.ok(keyframes.slice(1).every((frame, i) => frame.offset > keyframes[i].offset));
    }
    for (const pet of [cat, dog, rabbit]) {
      assert.ok(pet.keyframes.every(({ easing }) => easing === "steps(1, end)"));
      assert.equal(new Set(pet.keyframes.map(({ transform }) => transform)).size, 8);
      assert.ok(!pet.keyframes.some(({ transform }) => transform === "translate(-22px, -22px)"), "center pose is static only");
    }
    assert.ok(dog.options.duration < cat.options.duration && cat.options.duration < rabbit.options.duration);
    assert.ok(rocket.keyframes.some(({ transform }) => transform.startsWith("translate(2px, -2px)")));
    assert.equal(cat.options.iterations, Infinity);
    assert.equal(cat.startTime, 0, "marks mounted later move in step");
    assert.equal(rocket.startTime, 0);
  } finally {
    act(() => renderer.unmount());
  }
});

test("the chosen mark shows on running rows in By project and By relation", (t) => {
  const project = ref("project", "host-a", "prj");
  const running = ref("workspace", "host-a", "w-run");
  const agent = ref("agent", "host-a", "a-run");
  const mount = (appearance, byRelation) => {
    const harness = makeHarness({
      locale: "en",
      appearance,
      projects: [{ ref: project, hostId: "host-a", displayName: "App", rootPath: "/app", iconRevision: null }],
      workspaces: [
        {
          ref: running, hostId: "host-a", project, pinnedAt: null, labels: [], background: false, branch: null,
          createdAt: "2026-01-01T10:00:00Z", lastPromptAt: null, parentAgent: null, indicator: "running",
          indicatorLabel: null, id: "w-run", projectId: "prj", projectDisplayName: "App", name: "Build",
          title: "Build", status: "running", statusEnteredAt: null, archivingAt: null, diffStat: null,
        },
      ],
      agents: [
        {
          ref: agent, hostId: "host-a", workspace: running, parentAgent: null, background: false,
          createdAt: "2026-01-01T10:00:00Z", lastPromptAt: null, title: "Build", status: "running",
          backgroundWork: { count: 0 }, requiresAttention: false, attentionReason: null,
        },
      ],
    });
    const renderer = harness.mount();
    t.after(() => harness.unmount());
    if (byRelation) {
      act(() => renderer.root.findByProps({ accessibilityLabel: "By relation", accessibilityRole: "button" }).props.onPress());
    }
    const row = renderer.root.findByProps({ accessibilityLabel: "Open Build", accessibilityRole: "button" });
    return petsIn(row);
  };
  for (const byRelation of [false, true]) {
    assert.deepEqual(mount({ runningIndicator: "cat" }, byRelation), [["cat", 22]], `cat, byRelation=${byRelation}`);
    assert.deepEqual(mount({}, byRelation), [], `spinner by default, byRelation=${byRelation}`);
  }
});

test("a folded project shows the chosen mark on its icon", (t) => {
  const project = ref("project", "host-a", "prj");
  const running = ref("workspace", "host-a", "w-run");
  const harness = makeHarness({
    locale: "en",
    appearance: { runningIndicator: "rabbit" },
    projects: [{ ref: project, hostId: "host-a", displayName: "App", rootPath: "/app", iconRevision: null }],
    workspaces: [
      {
        ref: running, hostId: "host-a", project, pinnedAt: null, labels: [], background: false, branch: null,
        createdAt: "2026-01-01T10:00:00Z", lastPromptAt: null, parentAgent: null, indicator: "running",
        indicatorLabel: null, id: "w-run", projectId: "prj", projectDisplayName: "App", name: "Build",
        title: "Build", status: "running", statusEnteredAt: null, archivingAt: null, diffStat: null,
      },
    ],
    collapsed: [`p:${project.key}`],
  });
  const renderer = harness.mount();
  t.after(() => harness.unmount());
  const badge = renderer.root.findByProps({ accessibilityLabel: "Working", accessibilityRole: "text" });
  assert.deepEqual(petsIn(badge), [["rabbit", 14]]);
});

function settingsScreen(t, initial, compact = false) {
  const { appearanceDocument } = createLoader()("shared/settings.ts");
  const values = appearanceDocument.schema.parse(initial);
  const saves = [];
  const load = createLoader({
    "@getpaseo/plugin/client": {
      useSettings: () => ({
        status: "ready", revision: "r1", values, saving: false, saveError: null,
        save: async (next) => { saves.push(next); return true; },
      }),
    },
  });
  const { AppearanceSettings } = load("client/settings-screen.tsx");
  let renderer;
  act(() => {
    renderer = create(React.createElement(AppearanceSettings, { theme, layout: { compact } }));
  });
  t.after(() => act(() => renderer.unmount()));
  const preview = () => renderer.root.findByProps({ title: "Preview" });
  const press = (label) => act(() => renderer.root.findByProps({ accessibilityLabel: label }).props.onPress());
  return { renderer, saves, preview, press };
}

test("all five marks are one tap away and both preview sizes follow the selection", async (t) => {
  const { renderer, saves, preview, press } = settingsScreen(t, { runningIndicator: "dog", textSize: 14 }, true);
  const options = () => renderer.root.findAllByProps({ accessibilityRole: "radio" });
  assert.deepEqual(options().map((option) => option.props.accessibilityLabel),
    ["Spinning circle", "Running cat", "Running dog", "Hopping rabbit", "Launching rocket"]);
  assert.ok(options()[2].props.accessibilityState.checked);
  assert.equal(options()[2].props["aria-checked"], true);
  assert.deepEqual(petsIn(preview()), [["dog", 22], ["dog", 14]]);
  press("Hopping rabbit");
  assert.deepEqual(options().map((option) => option.props.accessibilityState.checked), [false, false, false, true, false]);
  assert.deepEqual(options().map((option) => option.props["aria-checked"]), [false, false, false, true, false]);
  assert.deepEqual(petsIn(preview()), [["rabbit", 22], ["rabbit", 14]]);
  await act(async () => {});
  assert.equal(saves.length, 1);
  assert.equal(saves[0].runningIndicator, "rabbit");
  assert.equal(saves[0].textSize, 14);
});

test("settings tabs expose each control once, keep the preview and do not save on navigation", (t) => {
  const { renderer, saves, preview, press } = settingsScreen(t, {});
  const controls = () => renderer.root.findAll((node) => ["SettingsSwitch", "SettingsSelect"].includes(node.type))
    .map((node) => node.props.label);
  const seen = [];
  assert.ok(renderer.root.findByProps({ accessibilityLabel: "Spinning circle" }).props.accessibilityState.checked);
  for (const [tab, label] of [["Activity", "Workspace status dots"], ["Lines", "Lines between workspaces"], ["Appearance", "Text size"], ["Workspaces", "Workspace title"]]) {
    press(tab);
    assert.ok(preview());
    const tabs = renderer.root.findAllByProps({ accessibilityRole: "tab" });
    assert.deepEqual(tabs.filter((node) => node.props["aria-selected"]).map((node) => node.props.accessibilityLabel), [tab]);
    assert.ok(controls().includes(label));
    assert.ok(controls().includes("Language"));
    seen.push(...controls().filter((name) => name !== "Language"));
  }
  assert.equal(new Set(seen).size, 18);
  assert.equal(seen.length, 18);
  assert.equal(saves.length, 0);
  act(() => renderer.root.findByProps({ label: "Workspace title" }).props.onValueChange("branch"));
  assert.ok(preview().findAllByType("Text").some((node) => node.props.children === "fix/login"));
  press("Activity");
  assert.ok(preview().findAllByType("Text").some((node) => node.props.children === "fix/login"));
});

test("Workspaces previews and saves the Show menu PR preference independently of labels", async (t) => {
  for (const compact of [false, true]) {
    const { renderer, saves, preview, press } = settingsScreen(t, {
      showPullRequests: !compact, showLabels: compact,
    }, compact);
    press("Workspaces");
    const toggle = () => renderer.root.findByProps({ label: "Pull requests" });
    const checkPreview = (shown) => {
      assert.equal(toggle().props.value, shown);
      assert.equal(preview().findAllByProps({ name: "GitPullRequest" }).length, Number(shown));
      assert.equal(preview().findAllByProps({ accessibilityLabel: "Checks passed" }).length, Number(shown));
      assert.equal(preview().findAllByProps({ accessibilityRole: "link" }).length, 0);
      assert.equal(renderer.root.findByProps({ label: "Labels" }).props.value, compact);
    };
    checkPreview(!compact);
    await act(async () => toggle().props.onValueChange(compact));
    checkPreview(compact);
    assert.equal(saves.length, 1);
    assert.equal(saves[0].showPullRequests, compact);
    assert.equal(saves[0].showLabels, compact);
  }
});

test("when both status displays are hidden, explain how to see the mark without changing settings", (t) => {
  const { renderer, saves, preview } = settingsScreen(t, { showStatusDots: false, showFoldedStatus: false });
  assert.ok(renderer.root.findAllByType("Text").some((node) => String(node.props.children).includes("Turn on workspace")));
  assert.equal(preview().findAllByType("Icon").some((node) => node.props.icon?.svg), false);
  assert.equal(saves.length, 0);
});

test("reduced motion leaves the selected artwork visible and releases the shared listener", async () => {
  let notify;
  let subscriptions = 0;
  let stops = 0;
  const load = createLoader({
    "react-native": {
      AccessibilityInfo: {
        isReduceMotionEnabled: async () => true,
        addEventListener: (_, listener) => {
          subscriptions++;
          notify = listener;
          return { remove: () => stops++ };
        },
      },
    },
  });
  const { RunningSpinner } = load("client/running-spinner.tsx");
  const starts = [];
  const createNodeMock = () => ({ animate() {
    starts.push(1);
    return { cancel() { starts.pop(); } };
  } });
  let renderer;
  await act(async () => {
    renderer = create([mark(RunningSpinner, "cat"), mark(RunningSpinner, "dog")], { createNodeMock });
  });
  try {
    assert.equal(subscriptions, 1);
    assert.equal(starts.length, 0);
    assert.deepEqual(petsIn(renderer.root), [["cat", 22], ["dog", 22]]);
    act(() => notify(false));
    assert.equal(starts.length, 2);
    act(() => notify(true));
    assert.equal(starts.length, 0);
  } finally {
    act(() => renderer.unmount());
  }
  assert.equal(stops, 1);
});

test("a color tap saves only the activity color and updates the running row and folded badge", async (t) => {
  const { renderer, saves, preview, press } = settingsScreen(t, { runningIndicator: "cat", textSize: 14 });
  const colors = () => preview().findAllByType("Icon").filter((node) => node.props.icon?.svg)
    .map((node) => node.props.color);
  assert.deepEqual(colors(), [theme.colors.foreground, theme.colors.foreground]);
  press("Pink");
  assert.deepEqual(colors(), ["#D6409F", "#D6409F"]);
  assert.ok(renderer.root.findByProps({ accessibilityLabel: "Pink" }).props.accessibilityState.selected);
  await act(async () => {});
  assert.equal(saves[0].runningColor, "#D6409F");
  assert.equal(saves[0].runningIndicator, "cat");
  assert.equal(saves[0].textSize, 14);
});

test("default color restores the theme without resetting the mark", async (t) => {
  const { saves, preview, press } = settingsScreen(t, { runningIndicator: "spinner", runningColor: "#D6409F" });
  press("Default color");
  await act(async () => {});
  assert.equal(saves[0].runningColor, null);
  assert.equal(saves[0].runningIndicator, "spinner");
  assert.equal(preview().findAllByType("Icon").find((node) => node.props.icon?.svg).props.color, theme.colors.accent);
});

test("line choices update both examples, persist independently of running color, and reset", async (t) => {
  const { renderer, saves, preview, press } = settingsScreen(t, { runningColor: "#30A46C", language: "en" }, true);
  press("Lines");
  const example = () => preview().findAllByType("View").map((node) => node.props.style)
    .find((style) => style?.borderBottomLeftRadius === 5);
  assert.equal(example().borderLeftWidth, 2);
  assert.equal(preview().findAllByProps({ testID: "rail-child-node" }).length, 1);
  press("3 px");
  assert.equal(example().borderLeftWidth, 3);
  await act(async () => {});
  press("Pink");
  assert.equal(example().borderColor, "#D6409F");
  await act(async () => {});
  assert.equal(saves.at(-1).relationColor, "#D6409F");
  assert.equal(saves.at(-1).relationWidth, 3);
  assert.equal(saves.at(-1).runningColor, "#30A46C");
  press("Default color");
  assert.notEqual(example().borderColor, "#D6409F");
  await act(async () => {});
  act(() => renderer.root.findByProps({ label: "Lines between workspaces" }).props.onValueChange(false));
  assert.equal(preview().findAllByProps({ testID: "rail-child-node" }).length, 0);
  assert.equal(example().borderLeftWidth, 3);
  await act(async () => {});
  act(() => renderer.root.findByType("SettingsAction").props.onPress());
  assert.equal(example().borderLeftWidth, 2);
  await act(async () => {});
  assert.equal(saves.at(-1).language, "en");
});
