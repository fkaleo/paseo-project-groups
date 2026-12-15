const assert = require("node:assert/strict");
const { test } = require("node:test");
const { act } = require("react-test-renderer");
const { makeHarness, ref, textOf } = require("./helpers/loader.cjs");

/**
 * The hover Archive button (#75) on workspace rows in By project and agent rows in By relation.
 * Three workspaces, each with one agent: a plain idle one, an idle worktree, and a running one.
 */
const alpha = ref("project", "host-a", "prj-alpha");
const wPlain = ref("workspace", "host-a", "w-plain");
const wTree = ref("workspace", "host-a", "w-tree");
const wBusy = ref("workspace", "host-a", "w-busy");
const aPlain = ref("agent", "host-a", "a-plain");
const aTree = ref("agent", "host-a", "a-tree");
const aBusy = ref("agent", "host-a", "a-busy");

function workspace(reference, title, { kind = "local", indicator = "done", createdAt }) {
  return {
    ref: reference, hostId: "host-a", project: alpha, pinnedAt: null, labels: [], background: false,
    branch: null, createdAt, lastPromptAt: createdAt, parentAgent: null, indicator, indicatorLabel: null,
    id: reference.id, projectId: "prj-alpha", projectDisplayName: "Alpha", name: title, title,
    status: indicator, statusEnteredAt: null, archivingAt: null, diffStat: null, kind,
  };
}

function agent(reference, home, title, { status = "idle", createdAt }) {
  return {
    ref: reference, hostId: "host-a", workspace: home, parentAgent: null, id: reference.id,
    workspaceId: home.id, status, background: false, createdAt, title, requiresAttention: false,
    attentionReason: null,
  };
}

function mount(t, { compact = false, platform = "web", byRelation = false, fail = null } = {}) {
  const archived = [];
  const archive = (kind, reference) => async () => {
    // A plain reason: the loader runs client code in its own realm, where this file's Error is foreign.
    if (fail) throw fail;
    archived.push([kind, reference.key]);
    return {};
  };
  const harness = makeHarness({
    locale: "en",
    compact,
    platform,
    projects: [{ ref: alpha, hostId: "host-a", displayName: "Alpha", rootPath: "/alpha", iconRevision: null }],
    workspaces: [
      workspace(wPlain, "Plain task", { createdAt: "2026-01-03T10:00:00Z" }),
      workspace(wTree, "Tree task", { kind: "worktree", createdAt: "2026-01-02T10:00:00Z" }),
      workspace(wBusy, "Busy task", { indicator: "running", createdAt: "2026-01-01T10:00:00Z" }),
    ],
    agents: [
      agent(aPlain, wPlain, "Plain task", { createdAt: "2026-01-03T10:00:00Z" }),
      agent(aTree, wTree, "Tree task", { createdAt: "2026-01-02T10:00:00Z" }),
      agent(aBusy, wBusy, "Busy task", { status: "running", createdAt: "2026-01-01T10:00:00Z" }),
    ],
    groups: [{ id: "g1", name: "Work", projects: [alpha.key] }],
    paseo: {
      workspaces: { ref: (reference) => ({ archive: archive("workspace", reference) }) },
      agents: { ref: (reference) => ({ archive: archive("agent", reference) }) },
    },
  });
  const renderer = harness.mount();
  t.after(() => harness.unmount());
  const press = (node) =>
    act(async () => {
      node.props.onPress();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  if (byRelation) {
    act(() => renderer.root.findByProps({ accessibilityLabel: "By relation", accessibilityRole: "button" }).props.onPress());
  }
  const archiveButtons = () =>
    renderer.root.findAll((node) => node.type?.name === "ActionButton" && node.props.icon === "Archive");
  const archiveButton = (name) =>
    renderer.root.find((node) => node.type?.name === "ActionButton" && node.props.label === `Archive ${name}`);
  const dialogArchive = () =>
    renderer.root.find((node) => node.type?.name === "DialogButton" && node.props.label === "Archive");
  const text = () => [renderer.toJSON()].flat().map(textOf).join("\n");
  return { harness, renderer, archived, press, archiveButtons, archiveButton, dialogArchive, text };
}

test("By project: Archive sits before ⋯ on workspace rows and archives a plain workspace at once", async (t) => {
  const { harness, renderer, archived, press, archiveButton } = mount(t);
  const plainButtons = renderer.root
    .findAll((node) => node.type?.name === "ActionButton" && node.props.label.endsWith("Plain task"))
    .map((node) => node.props.icon);
  assert.deepEqual(plainButtons, ["Archive", "Ellipsis"]);

  await press(archiveButton("Plain task"));
  assert.deepEqual(archived, [["workspace", wPlain.key]]);
  assert.deepEqual(harness.toasts, ["Workspace archived."]);
  assert.equal(renderer.root.findAll((node) => node.type?.name === "WorkspaceMenuDialog").length, 0);
});

test("By project: a worktree asks first, because Paseo may delete its folder", async (t) => {
  const { archived, press, archiveButton, dialogArchive, text } = mount(t);
  await press(archiveButton("Tree task"));
  assert.deepEqual(archived, [], "nothing is archived before the confirmation");
  assert.match(text(), /this workspace is a worktree/);

  await press(dialogArchive());
  assert.deepEqual(archived, [["workspace", wTree.key]]);
});

test("By project: a workspace with a running agent asks first and says the run stops", async (t) => {
  const { archived, press, archiveButton, dialogArchive, text } = mount(t);
  await press(archiveButton("Busy task"));
  assert.deepEqual(archived, []);
  assert.match(text(), /An agent is still running in this workspace\. Archiving stops it\./);

  await press(dialogArchive());
  assert.deepEqual(archived, [["workspace", wBusy.key]]);
});

test("a second click while an archive is on its way archives once", async (t) => {
  const { archived, archiveButton } = mount(t);
  const button = archiveButton("Plain task");
  await act(async () => {
    button.props.onPress();
    button.props.onPress();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  assert.deepEqual(archived, [["workspace", wPlain.key]]);
});

test("a failed archive reports the reason", async (t) => {
  const { harness, press, archiveButton } = mount(t, { fail: "daemon offline" });
  await press(archiveButton("Plain task"));
  assert.deepEqual(harness.toastErrors, ["Couldn't archive the workspace. daemon offline"]);
});

test("By relation: an idle agent archives at once and a running agent asks first", async (t) => {
  const { harness, archived, press, archiveButton, dialogArchive, text } = mount(t, { byRelation: true });
  await press(archiveButton("Plain task"));
  assert.deepEqual(archived, [["agent", aPlain.key]], "only the agent is archived, not its workspace");
  assert.deepEqual(harness.toasts, ["Agent archived."]);

  await press(archiveButton("Busy task"));
  assert.deepEqual(archived, [["agent", aPlain.key]]);
  assert.match(text(), /“Busy task” is still running\. Archiving it stops the agent\./);
  await press(dialogArchive());
  assert.deepEqual(archived, [["agent", aPlain.key], ["agent", aBusy.key]]);
});

for (const [name, options] of [
  ["a narrow layout", { compact: true }],
  ["the native app", { platform: "ios" }],
]) {
  test(`${name} keeps the ⋯ menu and shows no Archive button in either view`, (t) => {
    assert.equal(mount(t, options).archiveButtons().length, 0);
    assert.equal(mount(t, { ...options, byRelation: true }).archiveButtons().length, 0);
  });
}
