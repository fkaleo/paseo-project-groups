const assert = require("node:assert/strict");
const { test } = require("node:test");
const React = require("react");
const { act, create } = require("react-test-renderer");
const { createLoader, flattenStyle, makeHarness, ref, textOf, theme } = require("./helpers/loader.cjs");

/**
 * One shared fixture mounted in both By project and By relation modes:
 * - Two projects ("Alpha" and "Beta") in one group.
 * - Four workspaces with distinct name / createdAt / lastPromptAt orders so every sort mode
 *   produces a different ordering, plus a parent/child family spanning both projects,
 *   mixed statuses (done, attention/finished-unread, running), labels, and branches.
 */
function parityFixture() {
  const pAlpha = ref("project", "host-a", "prj-alpha");
  const pBeta = ref("project", "host-a", "prj-beta");

  const wZeta = ref("workspace", "host-a", "w-zeta");
  const wAlpha = ref("workspace", "host-a", "w-alpha");
  const wMid = ref("workspace", "host-a", "w-mid");
  const wBeta = ref("workspace", "host-a", "w-beta");

  const aZeta = ref("agent", "host-a", "a-zeta");
  const aAlpha = ref("agent", "host-a", "a-alpha");
  const aMid = ref("agent", "host-a", "a-mid");
  const aBeta = ref("agent", "host-a", "a-beta");

  const projects = [
    { ref: pAlpha, hostId: "host-a", displayName: "Alpha", rootPath: "/alpha", iconRevision: null },
    { ref: pBeta, hostId: "host-a", displayName: "Beta", rootPath: "/beta", iconRevision: null },
  ];

  // Orders inside Alpha:
  //   name:       Alpha task, Mid task, Zeta task
  //   created:    Mid task (Jan 4), Alpha task (Jan 3), Zeta task (Jan 1)
  //   lastPrompt: Zeta task (Jan 5), Mid task (Jan 3), Alpha task (Jan 2)
  // Orders across By relation roots (Zeta, Mid) and Zeta's children (Alpha, Beta):
  //   name:       roots [Mid, Zeta], children [Alpha, Beta]
  //   created:    roots [Mid (Jan 4), Zeta (Jan 1)], children [Alpha (Jan 3), Beta (Jan 2)]
  //   lastPrompt: roots [Zeta (Jan 5), Mid (Jan 3)], children [Beta (Jan 4), Alpha (Jan 2)]
  const workspaces = [
    {
      ref: wZeta, hostId: "host-a", project: pAlpha, pinnedAt: null, labels: ["urgent"], background: false,
      branch: "feat/zeta-branch", createdAt: "2026-01-01T10:00:00Z", lastPromptAt: "2026-01-05T10:00:00Z",
      parentAgent: null, indicator: "done", indicatorLabel: null, id: "w-zeta", projectId: "prj-alpha",
      projectDisplayName: "Alpha", name: "Zeta task", title: "Zeta task", status: "done",
      statusEnteredAt: null, archivingAt: null, diffStat: null,
    },
    {
      ref: wAlpha, hostId: "host-a", project: pAlpha, pinnedAt: null, labels: ["backend"], background: false,
      branch: "fix/alpha-branch", createdAt: "2026-01-03T10:00:00Z", lastPromptAt: "2026-01-02T10:00:00Z",
      parentAgent: aZeta, indicator: "attention", indicatorLabel: null, id: "w-alpha", projectId: "prj-alpha",
      projectDisplayName: "Alpha", name: "Alpha task", title: "Alpha task", status: "attention",
      statusEnteredAt: null, archivingAt: null, diffStat: null,
    },
    {
      ref: wMid, hostId: "host-a", project: pAlpha, pinnedAt: null, labels: ["frontend"], background: false,
      branch: "chore/mid-branch", createdAt: "2026-01-04T10:00:00Z", lastPromptAt: "2026-01-03T10:00:00Z",
      parentAgent: null, indicator: "running", indicatorLabel: null, id: "w-mid", projectId: "prj-alpha",
      projectDisplayName: "Alpha", name: "Mid task", title: "Mid task", status: "running",
      statusEnteredAt: null, archivingAt: null, diffStat: null,
    },
    {
      ref: wBeta, hostId: "host-a", project: pBeta, pinnedAt: null, labels: ["docs"], background: false,
      branch: "feat/beta-branch", createdAt: "2026-01-02T10:00:00Z", lastPromptAt: "2026-01-04T10:00:00Z",
      parentAgent: aZeta, indicator: "done", indicatorLabel: null, id: "w-beta", projectId: "prj-beta",
      projectDisplayName: "Beta", name: "Beta task", title: "Beta task", status: "done",
      statusEnteredAt: null, archivingAt: null, diffStat: null,
    },
  ];

  const agents = [
    {
      ref: aZeta, hostId: "host-a", workspace: wZeta, parentAgent: null, id: "a-zeta", workspaceId: "w-zeta",
      status: "idle", background: false, createdAt: "2026-01-01T10:00:00Z", title: "Zeta task",
      requiresAttention: false,
    },
    {
      ref: aBeta, hostId: "host-a", workspace: wBeta, parentAgent: aZeta, id: "a-beta", workspaceId: "w-beta",
      status: "idle", background: false, createdAt: "2026-01-02T10:00:00Z", title: "Beta task",
      requiresAttention: false,
    },
    {
      ref: aAlpha, hostId: "host-a", workspace: wAlpha, parentAgent: aZeta, id: "a-alpha", workspaceId: "w-alpha",
      status: "idle", background: false, createdAt: "2026-01-03T10:00:00Z", title: "Alpha task",
      requiresAttention: true,
    },
    {
      ref: aMid, hostId: "host-a", workspace: wMid, parentAgent: null, id: "a-mid", workspaceId: "w-mid",
      status: "running", background: false, createdAt: "2026-01-04T10:00:00Z", title: "Mid task",
      requiresAttention: false,
    },
  ];

  const groups = [{ id: "g1", name: "Work", projects: [pAlpha.key, pBeta.key] }];
  return { projects, workspaces, agents, groups };
}

function mountFixture(t, appearance = {}, { byRelation = false } = {}) {
  const data = parityFixture();
  const harness = makeHarness({
    locale: "en",
    projects: data.projects,
    workspaces: data.workspaces,
    agents: data.agents,
    groups: data.groups,
    appearance,
  });
  const renderer = harness.mount();
  t.after(() => harness.unmount());
  if (byRelation) {
    const toggle = renderer.root.findByProps({ accessibilityLabel: "By relation", accessibilityRole: "button" });
    act(() => toggle.props.onPress());
  }
  return { harness, renderer };
}

function workspaceRowTitles(renderer) {
  return renderer.root
    .findAll((node) => node.type === "Pressable" && String(node.props.accessibilityLabel ?? "").startsWith("Open "))
    .map((node) => node.props.accessibilityLabel.slice("Open ".length));
}

function statusOfRow(renderer, load, title) {
  const { StatusDot } = load("client/rows.tsx");
  const row = renderer.root.findByProps({ accessibilityLabel: `Open ${title}`, accessibilityRole: "button" });
  const dot = row.findByType(StatusDot);
  return { color: dot.props.color, running: Boolean(dot.props.running) };
}

// --- Sort (name, created, lastPrompt) ---

test("By project honours workspaceSort: name, created, and lastPrompt", (t) => {
  const byName = mountFixture(t, { workspaceSort: "name" });
  assert.deepEqual(workspaceRowTitles(byName.renderer), ["Alpha task", "Mid task", "Zeta task", "Beta task"]);

  const byCreated = mountFixture(t, { workspaceSort: "created" });
  assert.deepEqual(workspaceRowTitles(byCreated.renderer), ["Mid task", "Alpha task", "Zeta task", "Beta task"]);

  const byLastPrompt = mountFixture(t, { workspaceSort: "lastPrompt" });
  assert.deepEqual(workspaceRowTitles(byLastPrompt.renderer), ["Zeta task", "Mid task", "Alpha task", "Beta task"]);
});

test(
  "By relation honours workspaceSort: name, created, and lastPrompt",
  (t) => {
    const byName = mountFixture(t, { workspaceSort: "name" }, { byRelation: true });
    assert.deepEqual(workspaceRowTitles(byName.renderer), ["Mid task", "Zeta task", "Alpha task", "Beta task"]);

    const byCreated = mountFixture(t, { workspaceSort: "created" }, { byRelation: true });
    assert.deepEqual(workspaceRowTitles(byCreated.renderer), ["Mid task", "Zeta task", "Alpha task", "Beta task"]);

    const byLastPrompt = mountFixture(t, { workspaceSort: "lastPrompt" }, { byRelation: true });
    assert.deepEqual(workspaceRowTitles(byLastPrompt.renderer), ["Zeta task", "Beta task", "Alpha task", "Mid task"]);
  },
);

// --- Workspace title (title vs branch) ---

test("both modes show workspace titles when workspaceTitle is title", (t) => {
  const expected = ["Alpha task", "Beta task", "Mid task", "Zeta task"];
  const byProject = mountFixture(t, { workspaceTitle: "title" });
  const byRelation = mountFixture(t, { workspaceTitle: "title" }, { byRelation: true });
  assert.deepEqual([...workspaceRowTitles(byProject.renderer)].sort(), expected);
  assert.deepEqual([...workspaceRowTitles(byRelation.renderer)].sort(), expected);
});

test("By project shows branch names when workspaceTitle is branch", (t) => {
  const { renderer } = mountFixture(t, { workspaceTitle: "branch" });
  assert.deepEqual([...workspaceRowTitles(renderer)].sort(), [
    "chore/mid-branch",
    "feat/beta-branch",
    "feat/zeta-branch",
    "fix/alpha-branch",
  ]);
});

test(
  "By relation shows branch names when workspaceTitle is branch",
  (t) => {
    const { renderer } = mountFixture(t, { workspaceTitle: "branch" }, { byRelation: true });
    assert.deepEqual([...workspaceRowTitles(renderer)].sort(), [
      "chore/mid-branch",
      "feat/beta-branch",
      "feat/zeta-branch",
      "fix/alpha-branch",
    ]);
  },
);

// --- Show labels ---

test("By project honours showLabels on and off", (t) => {
  const shown = mountFixture(t, { showLabels: true });
  const shownText = textOf(shown.renderer.toJSON());
  for (const label of ["urgent", "backend", "frontend", "docs"]) {
    assert.ok(shownText.includes(label), `expected label "${label}" when showLabels is true`);
  }

  const hidden = mountFixture(t, { showLabels: false });
  const hiddenText = textOf(hidden.renderer.toJSON());
  for (const label of ["urgent", "backend", "frontend", "docs"]) {
    assert.ok(!hiddenText.includes(label), `expected label "${label}" hidden when showLabels is false`);
  }
});

test("By relation hides labels when showLabels is false", (t) => {
  const hidden = mountFixture(t, { showLabels: false }, { byRelation: true });
  const hiddenText = textOf(hidden.renderer.toJSON());
  for (const label of ["urgent", "backend", "frontend", "docs"]) {
    assert.ok(!hiddenText.includes(label));
  }
});

test(
  "By relation shows labels when showLabels is true",
  (t) => {
    const shown = mountFixture(t, { showLabels: true }, { byRelation: true });
    const shownText = textOf(shown.renderer.toJSON());
    for (const label of ["urgent", "backend", "frontend", "docs"]) {
      assert.ok(shownText.includes(label), `expected label "${label}" in By relation when showLabels is true`);
    }
  },
);

// --- Show branch ---

test("By project honours showBranch on and off", (t) => {
  const shown = mountFixture(t, { workspaceTitle: "title", showBranch: true });
  const shownText = textOf(shown.renderer.toJSON());
  for (const branch of ["feat/zeta-branch", "fix/alpha-branch", "chore/mid-branch", "feat/beta-branch"]) {
    assert.ok(shownText.includes(branch), `expected branch "${branch}" when showBranch is true`);
  }

  const hidden = mountFixture(t, { workspaceTitle: "title", showBranch: false });
  const hiddenText = textOf(hidden.renderer.toJSON());
  for (const branch of ["feat/zeta-branch", "fix/alpha-branch", "chore/mid-branch", "feat/beta-branch"]) {
    assert.ok(!hiddenText.includes(branch), `expected branch "${branch}" hidden when showBranch is false`);
  }
});

test("By relation hides branch subtitles when showBranch is false", (t) => {
  const hidden = mountFixture(t, { workspaceTitle: "title", showBranch: false }, { byRelation: true });
  const hiddenText = textOf(hidden.renderer.toJSON());
  for (const branch of ["feat/zeta-branch", "fix/alpha-branch", "chore/mid-branch", "feat/beta-branch"]) {
    assert.ok(!hiddenText.includes(branch));
  }
});

test(
  "By relation shows branch subtitles when showBranch is true",
  (t) => {
    const shown = mountFixture(t, { workspaceTitle: "title", showBranch: true }, { byRelation: true });
    const shownText = textOf(shown.renderer.toJSON());
    for (const branch of ["feat/zeta-branch", "fix/alpha-branch", "chore/mid-branch", "feat/beta-branch"]) {
      assert.ok(shownText.includes(branch), `expected branch "${branch}" in By relation when showBranch is true`);
    }
  },
);

// --- Status icons per workspace ---

test("both modes render matching running and done status indicators", (t) => {
  const byProject = mountFixture(t);
  const byRelation = mountFixture(t, {}, { byRelation: true });

  assert.deepEqual(statusOfRow(byProject.renderer, byProject.harness.load, "Mid task"), {
    color: theme.colors.accent,
    running: true,
  });
  assert.deepEqual(statusOfRow(byRelation.renderer, byRelation.harness.load, "Mid task"), {
    color: theme.colors.accent,
    running: true,
  });

  assert.deepEqual(statusOfRow(byProject.renderer, byProject.harness.load, "Zeta task"), {
    color: "transparent",
    running: false,
  });
  assert.deepEqual(statusOfRow(byRelation.renderer, byRelation.harness.load, "Zeta task"), {
    color: "transparent",
    running: false,
  });
});

test("By project renders green statusSuccess dot for finished-unread (attention) workspace", (t) => {
  const byProject = mountFixture(t);
  assert.deepEqual(statusOfRow(byProject.renderer, byProject.harness.load, "Alpha task"), {
    color: theme.colors.statusSuccess,
    running: false,
  });
});

test(
  "By relation renders green statusSuccess dot for finished-unread (attention) workspace",
  (t) => {
    const byRelation = mountFixture(t, {}, { byRelation: true });
    assert.deepEqual(statusOfRow(byRelation.renderer, byRelation.harness.load, "Alpha task"), {
      color: theme.colors.statusSuccess,
      running: false,
    });
  },
);

// --- Trailing timestamp, workspace color, status a11y, and host tag parity ---

test("both modes render TimeAgo when rowTrailing is timestamp", (t) => {
  const data = parityFixture();
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60_000).toISOString();
  data.workspaces[1].statusEnteredAt = fiveMinutesAgo;

  const mountMode = (byRelation) => {
    const harness = makeHarness({
      locale: "en",
      projects: data.projects,
      workspaces: data.workspaces,
      agents: data.agents,
      groups: data.groups,
      appearance: { rowTrailing: "timestamp" },
    });
    const renderer = harness.mount();
    t.after(() => harness.unmount());
    if (byRelation) {
      act(() =>
        renderer.root.findByProps({ accessibilityLabel: "By relation", accessibilityRole: "button" }).props.onPress(),
      );
    }
    return { harness, renderer };
  };

  const byProject = mountMode(false);
  const byRelation = mountMode(true);
  const { TimeAgo: ProjectTimeAgo } = byProject.harness.load("client/rows.tsx");
  const { TimeAgo: RelationTimeAgo } = byRelation.harness.load("client/rows.tsx");

  const projectTimers = byProject.renderer.root.findAllByType(ProjectTimeAgo);
  const relationTimers = byRelation.renderer.root.findAllByType(RelationTimeAgo);
  assert.equal(projectTimers.length, 1);
  assert.equal(relationTimers.length, 1);
  assert.equal(projectTimers[0].props.iso, fiveMinutesAgo);
  assert.equal(relationTimers[0].props.iso, fiveMinutesAgo);
  assert.ok(textOf(byRelation.renderer.toJSON()).includes("5m"), "By relation displays compact relative age");
});

test("By relation matches By project for custom workspace text color, openWithStatus a11y, and multi-host tag", (t) => {
  const projectRef = (hostId, id) => ({ kind: "project", hostId, id, key: JSON.stringify([hostId, id]) });
  const pAlpha = projectRef("host-a", "prj-alpha");
  const pRemote = projectRef("host-b", "prj-remote");
  const wAlpha = ref("workspace", "host-a", "w-alpha");
  const wRemote = ref("workspace", "host-b", "w-remote");
  const aAlpha = ref("agent", "host-a", "a-alpha");
  const aRemote = ref("agent", "host-b", "a-remote");

  const projects = [
    { ref: pAlpha, hostId: "host-a", displayName: "Alpha", rootPath: "/alpha", iconRevision: null },
    { ref: pRemote, hostId: "host-b", displayName: "Remote", rootPath: "/remote", iconRevision: null },
  ];
  const workspaces = [
    {
      ref: wAlpha, hostId: "host-a", project: pAlpha, pinnedAt: null, labels: [], background: false,
      branch: "main", createdAt: "2026-01-01T10:00:00Z", lastPromptAt: null, parentAgent: null,
      indicator: "running", indicatorLabel: "Working", id: "w-alpha", projectId: "prj-alpha",
      projectDisplayName: "Alpha", name: "Alpha task", title: "Alpha task", status: "running",
      statusEnteredAt: null, archivingAt: null, diffStat: null,
    },
    {
      ref: wRemote, hostId: "host-b", project: pRemote, pinnedAt: null, labels: [], background: false,
      branch: "feat/remote", createdAt: "2026-01-02T10:00:00Z", lastPromptAt: null, parentAgent: aAlpha,
      indicator: "done", indicatorLabel: null, id: "w-remote", projectId: "prj-remote",
      projectDisplayName: "Remote", name: "Remote task", title: "Remote task", status: "done",
      statusEnteredAt: null, archivingAt: null, diffStat: null,
    },
  ];
  const agents = [
    {
      ref: aAlpha, hostId: "host-a", workspace: wAlpha, parentAgent: null, id: "a-alpha", workspaceId: "w-alpha",
      status: "running", background: false, createdAt: "2026-01-01T10:00:00Z", title: "Alpha task",
      requiresAttention: false,
    },
    {
      ref: aRemote, hostId: "host-b", workspace: wRemote, parentAgent: aAlpha, id: "a-remote", workspaceId: "w-remote",
      status: "idle", background: false, createdAt: "2026-01-02T10:00:00Z", title: "Remote task",
      requiresAttention: false,
    },
  ];
  const customColor = "#e11d48";

  const load = createLoader({
    "@getpaseo/plugin/client": {
      useTranslation: () => ({ locale: "en" }),
      useSettings: (doc) => {
        if (doc.id === "groups") {
          return {
            status: "ready", revision: "g1",
            values: { groups: [{ id: "g1", name: "Work", projects: [pAlpha.key, pRemote.key] }], parents: {} },
            saving: false, saveError: null, save: async () => true, reset: async () => true, reload: async () => {},
          };
        }
        if (doc.id === "layout") {
          return {
            status: "ready", revision: "l1", values: { collapsed: [] },
            saving: false, saveError: null, save: async () => true, reset: async () => true, reload: async () => {},
          };
        }
        if (doc.id === "decorations") {
          return {
            status: "ready", revision: "d1",
            values: { groups: {}, projects: {}, workspaces: { [wAlpha.key]: { color: customColor } } },
            saving: false, saveError: null, save: async () => true, reset: async () => true, reload: async () => {},
          };
        }
        return {
          status: "ready", revision: "a1", values: doc.schema.parse({ showHostTags: true }),
          saving: false, saveError: null, save: async () => true, reset: async () => true, reload: async () => {},
        };
      },
      useHosts: () => [
        { serverId: "host-a", label: "MacBook", status: "online" },
        { serverId: "host-b", label: "Linux Box", status: "online" },
      ],
      useProjects: () => projects.map((p) => p.ref),
      useWorkspaces: (query = {}) => {
        const filtered = query.where ? workspaces.filter(query.where) : workspaces;
        if (!query.groupBy) return filtered.map((w) => w.ref);
        const grouped = new Map();
        for (const item of filtered) {
          const key = query.groupBy(item);
          if (!grouped.has(key)) grouped.set(key, []);
          grouped.get(key).push(item.ref);
        }
        return [...grouped.entries()].map(([key, items]) => ({ key, title: null, color: null, items }));
      },
      useAgents: (query = {}) => {
        const filtered = query.where ? agents.filter(query.where) : agents;
        if (!query.groupBy) return filtered.map((a) => a.ref);
        const grouped = new Map();
        for (const item of filtered) {
          const raw = query.groupBy(item);
          const keys = Array.isArray(raw) ? raw : [raw];
          for (const key of keys) {
            if (!grouped.has(key)) grouped.set(key, []);
            grouped.get(key).push(item.ref);
          }
        }
        return [...grouped.entries()].map(([key, items]) => ({ key, title: null, color: null, items }));
      },
      useProject: (pRef, selector) => {
        const snap = projects.find((p) => p.ref.key === pRef.key) ?? null;
        return snap && selector ? selector(snap) : snap;
      },
      useWorkspace: (wsRef, selector) => {
        const snap = workspaces.find((w) => w.ref.key === wsRef.key) ?? null;
        return snap && selector ? selector(snap) : snap;
      },
      useAgent: (aRef, selector) => {
        const snap = agents.find((a) => a.ref.key === aRef.key) ?? null;
        return snap && selector ? selector(snap) : snap;
      },
      useRpc: () => async () => ({ serverId: "host-a", projectIds: [] }),
      usePaseo: () => ({}),
    },
  });

  let SidebarComponent = null;
  load("index.client.tsx").default({
    openSettings() {},
    addSettingsScreen() { return () => {}; },
    addSidebarView(contribution) { SidebarComponent = contribution.Component; return () => {}; },
  });

  let renderer;
  act(() => {
    renderer = create(
      React.createElement(SidebarComponent, {
        theme,
        layout: { compact: false, platform: "web" },
        active: { workspace: null, agent: null },
        navigation: { openWorkspace() {}, openAgent() {}, openTerminal() {}, openProject() {} },
        dismiss() {},
      }),
      {
        createNodeMock: (el) =>
          el.type === "ScrollView"
            ? { scrollTo() {} }
            : { addEventListener() {}, removeEventListener() {}, querySelectorAll: () => [] },
      },
    );
  });
  t.after(() => act(() => renderer.unmount()));

  // Switch to By relation mode.
  act(() =>
    renderer.root.findByProps({ accessibilityLabel: "By relation", accessibilityRole: "button" }).props.onPress(),
  );

  // 1) openWithStatus accessibility label matches By project.
  const alphaRow = renderer.root.findByProps({
    accessibilityLabel: "Open Alpha task, Working",
    accessibilityRole: "button",
  });
  // 2) Custom workspace color applies to single-root workspace title in By relation.
  const alphaTitleText = alphaRow.findAllByType("Text").find((node) => textOf(node) === "Alpha task");
  assert.equal(flattenStyle(alphaTitleText.props.style).color, customColor, "By relation applies custom workspace color");

  // 3) Multi-host project host tags render beside project names when showHostTags is on.
  const relText = textOf(renderer.toJSON());
  assert.ok(relText.includes("MacBook"), "By relation displays host-a label when multiHost && showHostTags");
  assert.ok(relText.includes("Linux Box"), "By relation displays host-b label when multiHost && showHostTags");
});

// --- Toolbar ---

/** The toolbar's children after the By project / By relation switch, as [kind, outer width]. */
function toolbarTail(renderer, iconSize) {
  const relationButton = renderer.root.findByProps({ accessibilityLabel: "By relation", accessibilityRole: "button" });
  const modeSwitch = relationButton.parent;
  const toolbar = modeSwitch.parent;
  const children = toolbar.children.filter((child) => typeof child === "object");
  return children.slice(children.indexOf(modeSwitch) + 1).map((child) => {
    const style = flattenStyle(child.props.style);
    if (child.type === "Pressable" && child.props.accessibilityRole === "button" && style.padding !== undefined) {
      return [child.props.accessibilityLabel, iconSize + 2 * style.padding];
    }
    return [child.props.accessibilityLabel ?? child.type, style.width];
  });
}

test("the By project / By relation switch stays put: By relation keeps an empty slot as wide as Collapse all", (t) => {
  const { harness, renderer } = mountFixture(t);
  const { DEFAULT_APPEARANCE, lookFrom } = harness.load("client/look.tsx");
  const iconSize = lookFrom(DEFAULT_APPEARANCE).icon;

  const [fold] = toolbarTail(renderer, iconSize);
  assert.equal(fold[0], "Collapse all");

  act(() =>
    renderer.root.findByProps({ accessibilityLabel: "By relation", accessibilityRole: "button" }).props.onPress(),
  );
  const [slot] = toolbarTail(renderer, iconSize);
  assert.equal(slot[0], "View", "By relation shows an empty slot where Collapse all was");
  assert.equal(slot[1], fold[1], "the empty slot is as wide as the Collapse all button");
  const slotNode = renderer.root
    .findByProps({ accessibilityLabel: "By relation", accessibilityRole: "button" })
    .parent.parent.children.filter((child) => typeof child === "object")
    .find((child) => child.type === "View" && flattenStyle(child.props.style).width === slot[1]);
  assert.equal(slotNode.props.pointerEvents, "none", "the empty slot takes no presses");
  assert.equal(slotNode.children.length, 0, "the empty slot has nothing to read or press");
});

test("the chosen activity color applies to running marks only in both views", (t) => {
  for (const byRelation of [false, true]) {
    for (const runningIndicator of ["cat", "spinner", "rocket"]) {
      const runningColor = "#D6409F";
      const { harness, renderer } = mountFixture(t, { runningColor, runningIndicator }, { byRelation });
      const row = renderer.root.findByProps({ accessibilityLabel: "Open Mid task", accessibilityRole: "button" });
      const { RunningSpinner } = harness.load("client/running-spinner.tsx");
      assert.equal(row.findByType(RunningSpinner).props.color, runningColor);
      assert.equal(statusOfRow(renderer, harness.load, "Alpha task").color, theme.colors.statusSuccess);
    }
  }
});

test("whole animals have room before the name without shifting text when a task finishes", (t) => {
  for (const byRelation of [false, true]) {
    const { renderer, harness } = mountFixture(t, { runningIndicator: "cat" }, { byRelation });
    const { StatusDot } = harness.load("client/rows.tsx");
    const slots = ["Mid task", "Zeta task"].map((title) => {
      const row = renderer.root.findByProps({ accessibilityLabel: `Open ${title}`, accessibilityRole: "button" });
      const slot = flattenStyle(row.findByType(StatusDot).findByType("View").props.style);
      assert.ok(slot.width >= 22);
      assert.ok(flattenStyle(row.props.style).gap + slot.marginRight >= 6);
      if (byRelation) assert.ok(slot.marginLeft >= 0, "clear of the relationship line");
      return slot.width + slot.marginLeft + slot.marginRight;
    });
    assert.equal(slots[0], slots[1]);
    if (!byRelation) assert.equal(slots[0], 12, "workspace names keep their original indent");
  }
});

test("line width and color reach both the project rail and the relation tree", async (t) => {
  const color = "#D6409F";
  for (const width of [1, 3]) {
    const { renderer, harness } = mountFixture(t, { relationWidth: width, relationColor: color });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 30)); });
    const { withAlpha } = harness.load("client/relationship-rail.tsx");
    const rail = renderer.root.findByProps({ accessibilityElementsHidden: true, pointerEvents: "none" });
    const styles = (root) => root.findAllByType("View").map((node) => flattenStyle(node.props.style));
    assert.ok(styles(rail).some((s) => s.width === width && s.backgroundColor === withAlpha(color, 0.9)));
    const badge = renderer.root.findByProps({ accessibilityLabel: "2 child agents" });
    assert.equal(badge.findByType("Icon").props.color, withAlpha(color, 0.85));
    act(() => renderer.root.findByProps({ accessibilityLabel: "By relation" }).props.onPress());
    assert.ok(styles(renderer.root).some((s) => s.borderBottomLeftRadius && s.borderColor === color &&
      s.borderLeftWidth === width && s.borderBottomWidth === width));
  }
});

test("a local child shows its own model and thinking level in both sidebar views", (t) => {
  const fixture = parityFixture();
  const parent = fixture.agents.find((item) => item.title === "Mid task");
  parent.model = "parent-only";
  parent.thinkingOptionId = "medium";
  const child = ref("agent", "host-a", "local-agent");
  fixture.agents.push({ ...parent, ref: child, id: child.id, parentAgent: parent.ref,
    title: "Design", model: "gpt-6.3-astra", thinkingOptionId: "xhigh" });
  const harness = makeHarness({ ...fixture, locale: "en", compact: true });
  const renderer = harness.mount();
  t.after(() => harness.unmount());
  for (const mode of ["By project", "By relation"]) {
    act(() => renderer.root.findByProps({ accessibilityLabel: mode }).props.onPress());
    const row = renderer.root.findByProps({ accessibilityLabel: "Open Design" });
    assert.ok(textOf(row).includes("GPT-6.3 Astra · Extra High"));
    assert.ok(!textOf(renderer.toJSON()).includes("parent-only"));
    act(() => row.props.onPress());
    assert.equal(harness.openedAgents.at(-1), child);
  }
});

test("PR links survive pinned and relation rows with branch and labels hidden", (t) => {
  const fixture = parityFixture();
  fixture.workspaces[0].pinnedAt = "2026-01-05T00:00:00Z";
  const urls = [];
  const badge = { number: 42, state: "open", checks: { state: "failed" }, url: "https://github.com/team/app/pull/42" };
  const harness = makeHarness({
    ...fixture,
    appearance: { showLabels: false, showBranch: false },
    locale: "en",
    openExternalUrl: async (url) => urls.push(url),
    queryCache: ({ queryKey }) => {
      if (queryKey[1] !== "pull-requests") return {};
      const host = queryKey[2];
      return { data: {
        [JSON.stringify([host, "w-zeta", "feat/zeta-branch"])]: badge,
        [JSON.stringify([host, "w-alpha", "fix/alpha-branch"])]: { ...badge, checks: { state: "passed" }, number: 43, url: "https://github.com/team/app/pull/43" },
        [JSON.stringify([host, "w-mid", "previous"])]: badge,
        [JSON.stringify(["host-b", "w-beta", "feat/beta-branch"])]: badge,
      } };
    },
  });
  const renderer = harness.mount();
  t.after(() => harness.unmount());
  const links = () => renderer.root.findAll((node) => node.type === "Pressable" && node.props.accessibilityRole === "link");
  const check = () => {
    assert.deepEqual(links().map((node) => node.props.accessibilityLabel).sort(),
      ["Pull request #42", "Pull request #43"]);
    const lines = renderer.root.findAllByType(harness.load("client/rows.tsx").MetaLine).map(textOf);
    assert.ok(lines.some((line) => line.endsWith("42failed")));
    assert.ok(lines.some((line) => line.endsWith("43passed")));
  };
  check();
  const link = links()[0];
  const icon = () => link.findByType("Icon").props;
  assert.equal(textOf(link), "42");
  assert.equal(icon().name, "GitPullRequest");
  assert.equal(icon().color, theme.colors.statusSuccess);
  assert.equal(icon().size, 12);
  assert.equal(link.props.hitSlop, 4);
  act(() => link.props.onHoverIn());
  assert.equal(icon().name, "ExternalLink");
  assert.equal(icon().color, theme.colors.foreground);
  assert.equal(flattenStyle(link.findByType("Text").props.style).color, theme.colors.foreground);
  act(() => link.props.onHoverOut());
  assert.equal(icon().name, "GitPullRequest");
  let stopped = 0;
  const event = { stopPropagation: () => stopped++ };
  act(() => { link.props.onPressIn(event); link.props.onPress(event); });
  assert.equal(stopped, 2);
  assert.deepEqual(urls, [badge.url]);
  assert.deepEqual(harness.openedWorkspaces, []);
  act(() => renderer.root.findByProps({ accessibilityLabel: "Open Alpha task" }).props.onPress());
  assert.deepEqual(harness.openedAgents, [fixture.agents[2].ref]);
  act(() => renderer.root.findByProps({ accessibilityLabel: "Open Mid task" }).props.onPress());
  assert.deepEqual(harness.openedWorkspaces, [fixture.workspaces[2].ref]);
  act(() => renderer.root.findByProps({ accessibilityLabel: "By relation" }).props.onPress());
  check();
});

test("native PR metadata follows branch and project, with tabular numbers and state icons", (t) => {
  const { MetaLine } = createLoader()("client/rows.tsx");
  for (const [state, label, name, color, foreground] of [
    ["open", "7", "GitPullRequest", theme.colors.statusSuccess],
    ["merged", "7 Merged", "GitMerge", "#7347af"],
    ["merged", "7 Merged", "GitMerge", "#a890d5", "#ffffff"],
    ["closed", "7 Closed", "GitPullRequestClosed", theme.colors.statusDanger],
  ]) {
    let renderer;
    act(() => {
      renderer = create(React.createElement(MetaLine, {
        hostId: "host-a", project: "App", branch: "topic", labels: [],
        theme: foreground ? { colors: { ...theme.colors, foreground } } : theme,
        pr: { number: 7, state, url: "https://github.com/team/app/pull/7" },
      }));
    });
    t.after(() => act(() => renderer.unmount()));
    assert.equal(textOf(renderer.root), "topicApp" + label);
    const link = renderer.root.findByProps({ accessibilityRole: "link" });
    assert.equal(link.findByType("Icon").props.name, name);
    assert.equal(link.findByType("Icon").props.color, color);
    const style = flattenStyle(link.findByType("Text").props.style);
    assert.equal(style.color, foreground ?? theme.colors.foreground);
    assert.deepEqual([...style.fontVariant], ["tabular-nums"]);
    assert.equal(style.lineHeight, 16);
  }
});

test("hiding pull requests skips host queries in both views, including pinned rows", (t) => {
  const fixture = parityFixture();
  fixture.workspaces[0].pinnedAt = "2026-01-05T00:00:00Z";
  const queries = [];
  const harness = makeHarness({
    ...fixture,
    locale: "en",
    appearance: { showPullRequests: false, showBranch: true },
    queryCache: ({ queryKey }) => {
      if (queryKey[1] === "pull-requests") queries.push(queryKey);
      return {};
    },
  });
  const renderer = harness.mount();
  t.after(() => harness.unmount());
  for (const relation of [false, true]) {
    if (relation) act(() => renderer.root.findByProps({ accessibilityLabel: "By relation" }).props.onPress());
    assert.ok(textOf(renderer.toJSON()).includes("fix/alpha-branch"));
    assert.equal(renderer.root.findAllByProps({ accessibilityRole: "link" }).length, 0);
    assert.deepEqual(queries, []);
  }
});

test("only single-line workspace rows gain breathing room", (t) => {
  const { renderer } = mountFixture(t, { showBranch: false, showLabels: false });
  const row = renderer.root.findByProps({ accessibilityLabel: "Open Mid task" });
  assert.equal(flattenStyle(row.props.style).minHeight, 32);
  assert.equal(row.findAllByType("Text").filter((node) => textOf(node)).length, 1);
  const withBranch = mountFixture(t, { showBranch: true, showLabels: false });
  const detailed = withBranch.renderer.root.findByProps({ accessibilityLabel: "Open Mid task" });
  assert.equal(flattenStyle(detailed.props.style).minHeight, 28);
});

test("French check summaries use status colors in both themes and stay outside the link", (t) => {
  const { MetaLine } = makeHarness({ locale: "fr-FR" }).load("client/rows.tsx");
  for (const colors of [theme.colors, {
    ...theme.colors, foreground: "#eeeeee", surface0: "#191919",
    statusSuccess: "#6cb17b", statusDanger: "#d8847b", statusWarning: "#c09664",
  }]) {
    for (const [checks, label, color] of [
      [{ state: "failed" }, "en échec", colors.statusDanger],
      [{ state: "passed" }, "réussies", colors.statusSuccess],
      [{ state: "running", quarters: 2 }, "en cours", colors.statusWarning],
      [undefined, ""],
    ]) {
      let renderer;
      act(() => {
        renderer = create(React.createElement(MetaLine, {
          hostId: "host-a", branch: null, labels: [], theme: { colors },
          pr: { number: 4936, url: "https://github.com/team/app/pull/4936", state: "open", checks },
        }));
      });
      t.after(() => act(() => renderer.unmount()));
      const link = renderer.root.findByProps({ accessibilityRole: "link" });
      assert.equal(textOf(link), "4936");
      assert.equal(textOf(renderer.root), "4936" + label);
      assert.equal(flattenStyle(link.findByType("Text").props.style).color, colors.foreground);
      if (!checks) continue;
      const summary = renderer.root.findByProps({ accessibilityLabel: "Vérifications " + label });
      const icon = summary.findByType("Icon").props;
      assert.equal(icon.color, color);
      if (checks.state === "running") {
        assert.equal(require("@getpaseo/plugin").findSvgIconProblem(icon.icon.svg), null);
      } else {
        assert.equal(icon.icon, checks.state === "passed" ? "CircleCheck" : "CircleX");
      }
      assert.equal(flattenStyle(summary.findByType("Text").props.style).color, color);
    }
  }
});
