const assert = require("node:assert/strict");
const { test } = require("node:test");
const React = require("react");
const { act, create } = require("react-test-renderer");
const { createLoader, flattenStyle, makeHarness, plain, ref, textOf, theme } = require("./helpers/loader.cjs");

function sampleCrossProjectData() {
  const pCli = ref("project", "host-a", "mom_cli");
  const pRep = ref("project", "host-a", "mom-reports");
  const pPerm = ref("project", "host-b", "mom-permission-workbench");
  const pGroups = ref("project", "host-a", "paseo-project-groups");

  const wCli = ref("workspace", "host-a", "ws-cli");
  const wRep = ref("workspace", "host-a", "ws-rep");
  const wPerm = ref("workspace", "host-b", "ws-perm");
  const wGroups = ref("workspace", "host-a", "ws-groups");

  const aCli = ref("agent", "host-a", "ag-cli");
  const aRep = ref("agent", "host-a", "ag-rep");
  const aPerm = ref("agent", "host-b", "ag-perm");
  const aGroups = ref("agent", "host-a", "ag-groups");

  const projects = [
    { ref: pCli, hostId: "host-a", displayName: "mom_cli", iconRevision: null },
    { ref: pRep, hostId: "host-a", displayName: "mom-reports", iconRevision: null },
    { ref: pPerm, hostId: "host-b", displayName: "mom-permission-workbench", iconRevision: null },
    { ref: pGroups, hostId: "host-a", displayName: "paseo-project-groups", iconRevision: null },
  ];

  const workspaces = [
    {
      ref: wCli, hostId: "host-a", project: pCli, pinnedAt: null, labels: [], background: false,
      branch: "main", createdAt: "2026-01-01T00:00:00Z", lastPromptAt: null, parentAgent: null,
      indicator: "done", indicatorLabel: null, id: "ws-cli", projectId: "mom_cli",
      projectDisplayName: "mom_cli", name: "MOM CLI", title: "MOM CLI", status: "done",
      statusEnteredAt: null, archivingAt: null, diffStat: null,
    },
    {
      ref: wRep, hostId: "host-a", project: pRep, pinnedAt: null, labels: [], background: false,
      branch: "feat/reports", createdAt: "2026-01-02T00:00:00Z", lastPromptAt: null, parentAgent: aCli,
      indicator: "done", indicatorLabel: null, id: "ws-rep", projectId: "mom-reports",
      projectDisplayName: "mom-reports", name: "MOM报表", title: "MOM报表", status: "done",
      statusEnteredAt: null, archivingAt: null, diffStat: { additions: 33537, deletions: 3767 },
    },
    {
      ref: wPerm, hostId: "host-b", project: pPerm, pinnedAt: null, labels: [], background: false,
      branch: "feat/perm", createdAt: "2026-01-03T00:00:00Z", lastPromptAt: null, parentAgent: aCli,
      indicator: "running", indicatorLabel: "运行中", id: "ws-perm", projectId: "mom-permission-workbench",
      projectDisplayName: "mom-permission-workbench", name: "MOM 权限工作台", title: "MOM 权限工作台",
      status: "running", statusEnteredAt: null, archivingAt: null, diffStat: null,
    },
    {
      ref: wGroups, hostId: "host-a", project: pGroups, pinnedAt: null, labels: [], background: false,
      branch: "main", createdAt: "2026-01-04T00:00:00Z", lastPromptAt: null, parentAgent: null,
      indicator: "done", indicatorLabel: null, id: "ws-groups", projectId: "paseo-project-groups",
      projectDisplayName: "paseo-project-groups", name: "项目分组插件", title: "项目分组插件",
      status: "done", statusEnteredAt: null, archivingAt: null, diffStat: { additions: 961, deletions: 63 },
    },
  ];

  const agents = [
    {
      ref: aCli, hostId: "host-a", workspace: wCli, parentAgent: null, id: "ag-cli", workspaceId: "ws-cli",
      status: "idle", background: false, createdAt: "2026-01-01T00:00:00Z", title: "MOM CLI",
      requiresAttention: false,
    },
    {
      ref: aRep, hostId: "host-a", workspace: wRep, parentAgent: aCli, id: "ag-rep", workspaceId: "ws-rep",
      status: "idle", background: false, createdAt: "2026-01-02T00:00:00Z", title: "MOM报表",
      requiresAttention: false,
    },
    {
      ref: aPerm, hostId: "host-b", workspace: wPerm, parentAgent: aCli, id: "ag-perm", workspaceId: "ws-perm",
      status: "running", background: false, createdAt: "2026-01-03T00:00:00Z", title: "MOM 权限工作台",
      requiresAttention: false,
    },
    {
      ref: aGroups, hostId: "host-a", workspace: wGroups, parentAgent: null, id: "ag-groups", workspaceId: "ws-groups",
      status: "idle", background: false, createdAt: "2026-01-04T00:00:00Z", title: "项目分组插件",
      requiresAttention: false,
    },
  ];

  const groups = [
    { id: "mom", name: "MOM", projects: [pCli.key, pRep.key, pPerm.key] },
    { id: "paseo", name: "paseo插件", projects: [pGroups.key] },
  ];

  return {
    refs: { pCli, pRep, pPerm, pGroups, wCli, wRep, wPerm, wGroups, aCli, aRep, aPerm, aGroups },
    projects, workspaces, agents, groups,
  };
}

function tabFixture(extra = {}) {
  const data = sampleCrossProjectData();
  const root = data.agents[3];
  const tab = (id, title, parentAgent, status = "idle") => ({
    ...root, id, title, parentAgent, status, ref: ref("agent", "host-a", id),
  });
  const first = tab("local-1", "Design UI", root.ref, "running");
  const second = tab("local-2", "Write tests", root.ref, "running");
  const nested = tab("local-3", "Review UI", first.ref, "running");
  const background = { ...tab("hidden", "Background helper", root.ref), background: true };
  const unrelated = tab("unrelated", "Other conversation", null);
  const agents = [root, first, second, nested, background, ...(extra.unrelated ? [unrelated] : [])];
  const ws = { ...data.workspaces[3], title: "Workspace", pinnedAt: extra.pinned ? "2026-01-05" : null };
  return { root, first, second, nested, ws, fixture: { locale: "en", projects: [data.projects[3]], workspaces: [ws], agents } };
}

test("workspace children fold separately, keep the active tab and expose their own status without rails", async (t) => {
  const { fixture, root, first, second, nested, ws } = tabFixture();
  const harness = makeHarness({
    ...fixture, appearance: { showRelations: false, runningIndicator: "cat", runningColor: "#D6409F" },
    activeWorkspace: ws.ref, activeAgent: first.ref,
  });
  const renderer = harness.mount();
  t.after(() => harness.unmount());
  const button = (label) => renderer.root.findByProps({ accessibilityLabel: label, accessibilityRole: "button" });
  const names = () => renderer.root.findAllByType("Pressable").map((row) => row.props.accessibilityLabel)
    .filter((label) => label?.startsWith("Open "));
  assert.deepEqual(names(), ["Open Workspace", "Open Design UI", "Open Review UI", "Open Write tests"]);
  assert.equal(button("Open Workspace").props.accessibilityState.selected, false);
  const child = button("Open Design UI");
  assert.equal(child.props.accessibilityState.selected, true);
  const { RunningSpinner } = harness.load("client/running-spinner.tsx");
  const mark = child.findByType(RunningSpinner);
  assert.equal(mark.props.kind, "cat");
  assert.equal(mark.props.color, "#D6409F");
  assert.equal(button("Open Write tests").findAllByType(RunningSpinner).length, 1);
  assert.ok(flattenStyle(button("Open Review UI").props.style).paddingLeft > flattenStyle(child.props.style).paddingLeft);
  act(() => button("Open Review UI").props.onPress());
  assert.deepEqual(harness.openedAgents, [nested.ref]);
  act(() => {
    assert.ok(harness.fireKeyOnAgent(nested.ref.key, "p"));
    assert.ok(harness.fireKeyOnAgent(first.ref.key, "]"));
  });
  assert.deepEqual(harness.openedAgents, [nested.ref, first.ref, second.ref]);
  await act(async () => button("Hide subagents in Workspace (3)").props.onPress());
  assert.deepEqual(names(), ["Open Workspace"]);
  assert.equal(button("Open Workspace").props.accessibilityState.selected, true);
  assert.deepEqual([...harness.savedLayouts.at(-1)], [`w:${ws.ref.key}`]);
  assert.equal(harness.openedWorkspaces.length, 0);
  await act(async () => { assert.ok(harness.fireKeyOnAgent(root.ref.key, "]")); });
  assert.deepEqual([...harness.savedLayouts.at(-1)], []);
  assert.equal(harness.openedAgents.at(-1).key, first.ref.key);
  assert.equal(names().length, 4);
});

test("pinned parent has one set of subagents and obeys collapse all on compact screens", async (t) => {
  const { fixture, ws } = tabFixture({ pinned: true });
  const harness = makeHarness({ ...fixture, platform: "ios", compact: true, appearance: { showStatusDots: false } });
  const renderer = harness.mount();
  t.after(() => harness.unmount());
  const buttons = (label) => renderer.root.findAllByProps({ accessibilityRole: "button", accessibilityLabel: label });
  assert.equal(buttons("Open Design UI").length, 1);
  assert.equal(buttons("Open Design UI")[0].findAllByType(harness.load("client/rows.tsx").StatusDot).length, 0);
  await act(async () => buttons("Collapse all")[0].props.onPress());
  assert.ok(harness.savedLayouts.at(-1).includes(`w:${ws.ref.key}`));
  assert.equal(buttons("Open Design UI").length, 0);
  assert.equal(buttons("Open Workspace").length, 1);
  await act(async () => buttons("Expand all")[0].props.onPress());
  assert.equal(buttons("Open Design UI").length, 1);
});

test("a folded workspace never hides tabs in the full tree or admits background helpers", (t) => {
  const { fixture, ws, nested, first } = tabFixture({ unrelated: true });
  const harness = makeHarness({ ...fixture, collapsed: [`w:${ws.ref.key}`], activeAgent: nested.ref, activeWorkspace: ws.ref });
  const renderer = harness.mount();
  t.after(() => harness.unmount());
  const button = (label) => renderer.root.findByProps({ accessibilityLabel: label, accessibilityRole: "button" });
  assert.ok(!textOf(renderer.toJSON()).includes("Review UI"));
  act(() => button("By relation").props.onPress());
  assert.ok(!textOf(renderer.toJSON()).includes("Background helper"));
  assert.ok(button("Open Other conversation"));
  assert.equal(button("Open Review UI").props.accessibilityState.selected, true);
  act(() => { assert.ok(harness.fireKeyOnAgent(nested.ref.key, "p")); });
  assert.deepEqual(harness.openedAgents, [first.ref]);
  act(() => button("By project").props.onPress());
  assert.ok(!textOf(renderer.toJSON()).includes("Review UI"));
  assert.ok(button("Show subagents in Workspace (3)"));
  assert.equal(harness.savedLayouts.length, 0);
});

test("relationship-model keeps the model order without a comparator and tracks multi-level guides", () => {
  const load = createLoader();
  const model = load("client/relationship-model.ts");
  const solo = ref("agent", "h1", "solo");
  const root = ref("agent", "h1", "root");
  const c1 = ref("agent", "h1", "c1");
  const c2 = ref("agent", "h1", "c2");
  const g1 = ref("agent", "h2", "g1");

  const rel = model.agentRelationships([
    { key: "w:h1:w-solo", items: [solo] },
    { key: "w:h1:w-root", items: [root] },
    { key: "w:h1:w-c1", items: [c1] },
    { key: "w:h1:w-c2", items: [c2] },
    { key: "w:h2:w-g1", items: [g1] },
    { key: `a:${root.key}`, items: [c1, c2] },
    { key: `a:${c1.key}`, items: [g1] },
  ]);

  const rows = plain(model.relationshipRows(rel));
  assert.deepEqual(rows.map((r) => r.agent.id), ["solo", "root", "c1", "g1", "c2"]);
  assert.deepEqual(rows.map((r) => r.depth), [0, 0, 1, 2, 1]);
  assert.deepEqual(rows.map((r) => r.last), [true, true, false, true, true]);
  assert.deepEqual(rows[3].guides, [true], "grandchild under non-last child keeps ancestor vertical guide");
  assert.equal(model.activeFamily(rel, c1.key).parent.key, root.key);
  assert.equal(model.activeFamily(rel, solo.key), null);
});

test("relationship-model sorts roots and each family's children with the same comparator", () => {
  const load = createLoader();
  const model = load("client/relationship-model.ts");
  const names = { a: "À", b: "B", c: "c", d: "d", e: "e" };
  const agent = (id) => ref("agent", "h1", id);
  const [a, b, c, d, e] = ["a", "b", "c", "d", "e"].map(agent);

  // Listed in the reverse order; c and e are subagents of a, in other workspaces.
  const rel = model.agentRelationships([
    { key: "w:h1:w-e", items: [e] },
    { key: "w:h1:w-d", items: [d] },
    { key: "w:h1:w-c", items: [c] },
    { key: "w:h1:w-b", items: [b] },
    { key: "w:h1:w-a", items: [a] },
    { key: `a:${a.key}`, items: [e, c] },
  ]);
  const byName = (left, right) => names[left.id].localeCompare(names[right.id]);

  const rows = plain(model.relationshipRows(rel, byName));
  assert.deepEqual(rows.map((r) => r.agent.id), ["a", "c", "e", "b", "d"]);
  assert.deepEqual(rows.map((r) => r.depth), [0, 1, 1, 0, 0]);
  assert.deepEqual(rows.map((r) => r.last), [true, false, true, true, true]);
});

test("project view keeps workspace rows as the single entry without duplicate drawers/chips and never scrolls on click", async (t) => {
  const data = sampleCrossProjectData();
  const harness = makeHarness({
    projects: data.projects,
    workspaces: data.workspaces,
    agents: data.agents,
    groups: data.groups,
    activeAgent: data.refs.aRep,
    activeWorkspace: data.refs.wRep,
  });
  const renderer = harness.mount();
  t.after(() => harness.unmount());

  // Every useWorkspace call receives a real host-scoped WorkspaceRef object.
  assert.ok(harness.workspaceRefCalls.length > 0);
  for (const call of harness.workspaceRefCalls) {
    assert.equal(typeof call, "object", `useWorkspace received string instead of WorkspaceRef: ${String(call)}`);
    assert.equal(call.kind, "workspace");
    assert.ok(call.hostId && call.id && call.key);
  }
  assert.ok(
    harness.workspaceRefCalls.some((r) => r.hostId === "host-b" && r.id === "ws-perm"),
    "cross-host child workspace subscribed via host-b WorkspaceRef",
  );

  // No duplicate parent/child jump pills or expandable drawer buttons exist in project view.
  const allButtons = renderer.root.findAllByProps({ accessibilityRole: "button" });
  const duplicateJumpButtons = allButtons.filter((btn) =>
    /^(父|子|同父)\s/.test(String(btn.props.accessibilityLabel ?? "")),
  );
  assert.equal(duplicateJumpButtons.length, 0, "no inline quick-jump pills or duplicate entry buttons");
  assert.equal(
    renderer.root.findAllByProps({ accessibilityLabel: "2 个子 Agent", accessibilityRole: "button" }).length,
    0,
    "parent count badge must not be an expandable drawer toggle",
  );

  // Parent row still shows a quiet non-interactive count badge and related rows get surface1 highlight.
  const countBadge = renderer.root.findByProps({ accessibilityLabel: "2 个子 Agent", accessibilityRole: "text" });
  assert.equal(textOf(countBadge), "2 子");
  const parentRow = renderer.root.findByProps({ accessibilityLabel: "打开MOM CLI", accessibilityRole: "button" });
  assert.equal(flattenStyle(parentRow.props.style).backgroundColor, theme.colors.surface1);

  // Clicking an already-visible workspace row opens the agent WITHOUT calling scrollTo or changing folds.
  await act(async () => {
    parentRow.props.onPress();
    await new Promise((r) => setTimeout(r, 15));
  });
  assert.deepEqual(harness.openedAgents, [data.refs.aCli]);
  assert.equal(harness.scrollCalls.length, 0, "clicking an existing row must not scroll the sidebar");
  assert.equal(harness.savedLayouts.length, 0, "clicking an existing row must not alter fold state");
});

test("keyboard jump unfolds a collapsed group and project and minimally scrolls to reveal it", async (t) => {
  const data = sampleCrossProjectData();
  const harness = makeHarness({
    projects: data.projects,
    workspaces: data.workspaces,
    agents: data.agents,
    groups: [
      { id: "parent-grp", name: "Parent Group", projects: [data.refs.pCli.key] },
      { id: "child-grp", name: "Child Group", projects: [data.refs.pRep.key, data.refs.pPerm.key] },
    ],
    collapsed: ["g:parent-grp", `p:${data.refs.pCli.key}`, `p:${data.refs.pPerm.key}`],
    activeAgent: data.refs.aRep,
    activeWorkspace: data.refs.wRep,
  });
  const renderer = harness.mount();
  t.after(() => harness.unmount());

  await act(async () => {
    assert.equal(harness.fireKeyOnAgent(data.refs.aRep.key, "p"), true);
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 15));
  });

  assert.deepEqual(harness.openedAgents, [data.refs.aCli]);
  assert.equal(harness.savedLayouts.length, 1);
  assert.deepEqual(harness.savedLayouts[0], [`p:${data.refs.pPerm.key}`], "both parent group and parent project unfolded");
  assert.ok(
    renderer.root.findByProps({ accessibilityLabel: "打开MOM CLI", accessibilityRole: "button" }),
    "unfolded parent workspace row is now mounted",
  );
  assert.ok(harness.scrollCalls.length >= 1, "jumping to a collapsed target scrolls to reveal it");
});

test("same-workspace tabs appear in both views without inflating cross-workspace counts", (t) => {
  const pGroups = ref("project", "host-a", "paseo-project-groups");
  const pCross = ref("project", "host-b", "cross-project");
  const wMain = ref("workspace", "host-a", "ws-1");
  // Same opaque workspace ID ("ws-1") on a different host must stay distinct!
  const wOtherHost = ref("workspace", "host-b", "ws-1");

  const aRoot = ref("agent", "host-a", "ag-root");
  const aTabChild = ref("agent", "host-a", "ag-tab-child");
  const aTabGrandchild = ref("agent", "host-a", "ag-tab-grandchild");
  const aCrossHostChild = ref("agent", "host-b", "ag-cross-host-child");

  const harness = makeHarness({
    projects: [
      { ref: pGroups, hostId: "host-a", displayName: "paseo-project-groups", iconRevision: null },
      { ref: pCross, hostId: "host-b", displayName: "cross-project", iconRevision: null },
    ],
    workspaces: [
      {
        ref: wMain, hostId: "host-a", project: pGroups, pinnedAt: null, labels: [], background: false,
        branch: "main", createdAt: "2026-01-01T00:00:00Z", lastPromptAt: null, parentAgent: null,
        indicator: "done", indicatorLabel: null, id: "ws-1", projectId: "paseo-project-groups",
        projectDisplayName: "paseo-project-groups", name: "项目分组插件", title: "项目分组插件",
        status: "done", statusEnteredAt: null, archivingAt: null, diffStat: { additions: 961, deletions: 63 },
      },
      {
        ref: wOtherHost, hostId: "host-b", project: pCross, pinnedAt: null, labels: [], background: false,
        branch: "main", createdAt: "2026-01-02T00:00:00Z", lastPromptAt: null, parentAgent: aRoot,
        indicator: "running", indicatorLabel: "运行中", id: "ws-1", projectId: "cross-project",
        projectDisplayName: "cross-project", name: "远端跨工作区子 Agent", title: "远端跨工作区子 Agent",
        status: "running", statusEnteredAt: null, archivingAt: null, diffStat: null,
      },
    ],
    agents: [
      { ref: aRoot, hostId: "host-a", workspace: wMain, parentAgent: null, id: "ag-root", workspaceId: "ws-1", status: "idle", background: false, createdAt: "2026-01-01T00:00:00Z", title: "项目分组插件", requiresAttention: false },
      { ref: aTabChild, hostId: "host-a", workspace: wMain, parentAgent: aRoot, id: "ag-tab-child", workspaceId: "ws-1", status: "running", background: false, createdAt: "2026-01-02T00:00:00Z", title: "同窗口子标签", requiresAttention: false },
      { ref: aTabGrandchild, hostId: "host-a", workspace: wMain, parentAgent: aTabChild, id: "ag-tab-grandchild", workspaceId: "ws-1", status: "idle", background: false, createdAt: "2026-01-03T00:00:00Z", title: "同窗口孙标签", requiresAttention: false },
      { ref: aCrossHostChild, hostId: "host-b", workspace: wOtherHost, parentAgent: aRoot, id: "ag-cross-host-child", workspaceId: "ws-1", status: "running", background: false, createdAt: "2026-01-04T00:00:00Z", title: "远端跨工作区子 Agent", requiresAttention: false },
    ],
    groups: [{ id: "g1", name: "paseo插件", projects: [pGroups.key, pCross.key] }],
    activeAgent: aRoot,
    activeWorkspace: wMain,
  });
  const renderer = harness.mount();
  t.after(() => harness.unmount());

  // One running local tab, one idle tab and one external child.
  const projectText = textOf(renderer.toJSON());
  assert.ok(projectText.includes("同窗口子标签"));
  assert.ok(!projectText.includes("同窗口孙标签"), "idle grandchild is hidden");
  assert.equal(
    renderer.root.findAllByProps({ accessibilityLabel: "打开项目分组插件", accessibilityRole: "button" }).length,
    1,
    "workspace row must not duplicate its parent agent underneath",
  );
  const countBadge = renderer.root.findByProps({ accessibilityLabel: "1 个子 Agent", accessibilityRole: "text" });
  assert.equal(textOf(countBadge), "1 子");

  // Keyboard `]` from parent jumps directly to the cross-host child, skipping same-workspace tabs.
  act(() => {
    assert.equal(harness.fireKeyOnAgent(aRoot.key, "]"), true);
  });
  assert.deepEqual(harness.openedAgents, [aCrossHostChild]);

  // The full tree shows both local and remote descendants.
  const relToggle = renderer.root.findByProps({ accessibilityLabel: "按关系", accessibilityRole: "button" });
  act(() => relToggle.props.onPress());
  const relText = textOf(renderer.toJSON());
  assert.ok(relText.includes("同窗口子标签"), "running child is visible in the relation view");
  assert.ok(!relText.includes("同窗口孙标签"), "idle grandchild is hidden in the relation view");
  assert.ok(relText.includes("项目分组插件"));
  assert.ok(relText.includes("远端跨工作区子 Agent"));
});

test("same workspace with multiple true root agents keeps a single workspace row and missing parents fabricate no link", (t) => {
  const p1 = ref("project", "host-a", "monorepo");
  const w1 = ref("workspace", "host-a", "ws-multi-root");
  const wOrphan = ref("workspace", "host-a", "ws-orphan");

  const aRoot1 = ref("agent", "host-a", "ag-root-1");
  const aRoot2 = ref("agent", "host-a", "ag-root-2");
  const aTabOfRoot1 = ref("agent", "host-a", "ag-tab-1");
  const aMissingParent = ref("agent", "host-a", "ag-archived-parent");
  const aOrphan = ref("agent", "host-a", "ag-orphan");

  const harness = makeHarness({
    projects: [{ ref: p1, hostId: "host-a", displayName: "monorepo", iconRevision: null }],
    workspaces: [
      {
        ref: w1, hostId: "host-a", project: p1, pinnedAt: null, labels: [], background: false,
        branch: "main", createdAt: "2026-01-01T00:00:00Z", lastPromptAt: null, parentAgent: null,
        indicator: "done", indicatorLabel: null, id: "ws-multi-root", projectId: "monorepo",
        projectDisplayName: "monorepo", name: "Multi Root WS", title: "Multi Root WS",
        status: "done", statusEnteredAt: null, archivingAt: null, diffStat: null,
      },
      {
        ref: wOrphan, hostId: "host-a", project: p1, pinnedAt: null, labels: [], background: false,
        branch: "fix/orphan", createdAt: "2026-01-02T00:00:00Z", lastPromptAt: null, parentAgent: aMissingParent,
        indicator: "done", indicatorLabel: null, id: "ws-orphan", projectId: "monorepo",
        projectDisplayName: "monorepo", name: "Orphan WS", title: "Orphan WS",
        status: "done", statusEnteredAt: null, archivingAt: null, diffStat: null,
      },
    ],
    agents: [
      { ref: aRoot1, hostId: "host-a", workspace: w1, parentAgent: null, id: "ag-root-1", workspaceId: "ws-multi-root", status: "idle", background: false, createdAt: "2026-01-01T00:00:00Z", title: "Root One", requiresAttention: false },
      { ref: aRoot2, hostId: "host-a", workspace: w1, parentAgent: null, id: "ag-root-2", workspaceId: "ws-multi-root", status: "idle", background: false, createdAt: "2026-01-02T00:00:00Z", title: "Root Two", requiresAttention: false },
      { ref: aTabOfRoot1, hostId: "host-a", workspace: w1, parentAgent: aRoot1, id: "ag-tab-1", workspaceId: "ws-multi-root", status: "running", background: false, createdAt: "2026-01-03T00:00:00Z", title: "Inner Tab", requiresAttention: false },
      { ref: aOrphan, hostId: "host-a", workspace: wOrphan, parentAgent: aMissingParent, id: "ag-orphan", workspaceId: "ws-orphan", status: "idle", background: false, createdAt: "2026-01-04T00:00:00Z", title: "Orphan Agent", requiresAttention: false },
    ],
    groups: [{ id: "g1", name: "Work", projects: [p1.key] }],
    activeAgent: aOrphan,
    activeWorkspace: wOrphan,
  });
  const renderer = harness.mount();
  t.after(() => harness.unmount());

  // Multi-root workspace renders exactly one WorkspaceRow with default workspace navigation.
  const multiWsBtn = renderer.root.findByProps({ accessibilityLabel: "打开Multi Root WS", accessibilityRole: "button" });
  assert.equal(renderer.root.findAllByProps({ accessibilityLabel: "打开Root One", accessibilityRole: "button" }).length, 0);
  assert.equal(renderer.root.findAllByProps({ accessibilityLabel: "打开Root Two", accessibilityRole: "button" }).length, 0);
  assert.ok(textOf(renderer.toJSON()).includes("Inner Tab"));
  act(() => multiWsBtn.props.onPress());
  assert.deepEqual(harness.openedWorkspaces, [w1]);

  // Missing parent keeps normal WorkspaceRow & default navigation without fabricating a relationship.
  const orphanWsBtn = renderer.root.findByProps({ accessibilityLabel: "打开Orphan WS", accessibilityRole: "button" });
  assert.equal(harness.fireKeyOnAgent(aOrphan.key, "p"), false, "missing parent must not navigate");
  act(() => orphanWsBtn.props.onPress());
  assert.deepEqual(harness.openedWorkspaces, [w1, wOrphan]);
  assert.deepEqual(harness.openedAgents, []);
  assert.equal(harness.scrollCalls.length, 0);
});

test("By relation view displays clickable tree rows with full project names, no duplicate jump strip, and no scroll on click", async (t) => {
  const data = sampleCrossProjectData();
  const harness = makeHarness({
    projects: data.projects,
    workspaces: data.workspaces,
    agents: data.agents,
    groups: data.groups,
    activeAgent: null,
    activeWorkspace: data.refs.wRep,
  });
  const renderer = harness.mount();
  t.after(() => harness.unmount());

  const relToggle = renderer.root.findByProps({ accessibilityLabel: "按关系", accessibilityRole: "button" });
  act(() => relToggle.props.onPress());
  harness.scrollCalls.length = 0;

  const treeText = textOf(renderer.toJSON());
  assert.ok(treeText.includes("MOM CLI"));
  assert.ok(treeText.includes("MOM报表"));
  assert.ok(treeText.includes("MOM 权限工作台"));
  assert.ok(treeText.includes("mom-permission-workbench"), "full project name visible in relation tree");
  assert.ok(treeText.includes("+33537"), "diff stats visible in relation tree");

  // Single-agent workspace fallback still highlights MOM报表 as selected in relation tree.
  const repRow = renderer.root.findByProps({ accessibilityLabel: "打开MOM报表", accessibilityRole: "button" });
  assert.equal(repRow.props.accessibilityState.selected, true);

  // Clicking a tree row opens the agent directly without scrolling.
  const permRow = renderer.root.findByProps({ accessibilityLabel: "打开MOM 权限工作台，运行中", accessibilityRole: "button" });
  await act(async () => {
    permRow.props.onPress();
    await new Promise((r) => setTimeout(r, 15));
  });
  assert.deepEqual(harness.openedAgents, [data.refs.aPerm]);
  assert.equal(harness.scrollCalls.length, 0, "clicking a tree row must not call scrollTo");
});

test("By relation view shows workspace branch under row only when Branch display setting is on", async (t) => {
  const data = sampleCrossProjectData();

  const onHarness = makeHarness({
    projects: data.projects,
    workspaces: data.workspaces,
    agents: data.agents,
    groups: data.groups,
    appearance: { showBranch: true },
  });
  const onRenderer = onHarness.mount();
  t.after(() => onRenderer && onHarness.unmount());
  const onToggle = onRenderer.root.findByProps({ accessibilityLabel: "按关系", accessibilityRole: "button" });
  act(() => onToggle.props.onPress());
  const repRowOn = onRenderer.root.findByProps({ accessibilityLabel: "打开MOM报表", accessibilityRole: "button" });
  assert.ok(textOf(repRowOn).includes("feat/reports"), "branch should show under its row when showBranch is on");

  const offHarness = makeHarness({
    projects: data.projects,
    workspaces: data.workspaces,
    agents: data.agents,
    groups: data.groups,
    appearance: { showBranch: false },
  });
  const offRenderer = offHarness.mount();
  t.after(() => offRenderer && offHarness.unmount());
  const offToggle = offRenderer.root.findByProps({ accessibilityLabel: "按关系", accessibilityRole: "button" });
  act(() => offToggle.props.onPress());
  const repRowOff = offRenderer.root.findByProps({ accessibilityLabel: "打开MOM报表", accessibilityRole: "button" });
  assert.ok(!textOf(repRowOff).includes("feat/reports"), "branch should be absent when showBranch is off");
});

test("By relation shows the branch and the labels on one meta line, like By project", (t) => {
  const data = sampleCrossProjectData();
  data.workspaces[1].labels = ["urgent"];
  const harness = makeHarness({
    projects: data.projects,
    workspaces: data.workspaces,
    agents: data.agents,
    groups: data.groups,
    appearance: { showBranch: true, showLabels: true },
  });
  const renderer = harness.mount();
  t.after(() => harness.unmount());
  const { MetaLine } = harness.load("client/rows.tsx");
  act(() => renderer.root.findByProps({ accessibilityLabel: "按关系", accessibilityRole: "button" }).props.onPress());

  const row = renderer.root.findByProps({ accessibilityLabel: "打开MOM报表", accessibilityRole: "button" });
  const lines = row.findAllByType(MetaLine);
  assert.equal(lines.length, 1, "one meta line, not one for the branch and one for the labels");
  assert.equal(lines[0].props.branch, "feat/reports");
  assert.deepEqual([...lines[0].props.labels], ["urgent"]);
});

test("By relation view shows workspace labels only when Labels display setting is on", async (t) => {
  const withLabels = sampleCrossProjectData();
  withLabels.workspaces[1].labels = ["urgent"];

  const shownHarness = makeHarness({
    projects: withLabels.projects,
    workspaces: withLabels.workspaces,
    agents: withLabels.agents,
    groups: withLabels.groups,
    appearance: { showLabels: true },
  });
  const shownRenderer = shownHarness.mount();
  t.after(() => shownHarness.unmount());

  act(() => {
    shownRenderer.root.findByProps({ accessibilityLabel: "按关系", accessibilityRole: "button" }).props.onPress();
  });
  assert.ok(textOf(shownRenderer.toJSON()).includes("urgent"), "label chip shows in By relation when showLabels is true");

  const hiddenHarness = makeHarness({
    projects: withLabels.projects,
    workspaces: withLabels.workspaces,
    agents: withLabels.agents,
    groups: withLabels.groups,
    appearance: { showLabels: false },
  });
  const hiddenRenderer = hiddenHarness.mount();
  t.after(() => hiddenHarness.unmount());

  act(() => {
    hiddenRenderer.root.findByProps({ accessibilityLabel: "按关系", accessibilityRole: "button" }).props.onPress();
  });
  assert.equal(textOf(hiddenRenderer.toJSON()).includes("urgent"), false, "label chip is hidden in By relation when showLabels is false");
});

test("By relation uses branch title for single-agent workspaces when Title is Branch and falls back when branch is null", (t) => {
  const data = sampleCrossProjectData();
  data.workspaces[3].branch = null;
  const wShared = ref("workspace", "host-a", "ws-shared");
  const aShared1 = ref("agent", "host-a", "ag-shared-1");
  const aShared2 = ref("agent", "host-a", "ag-shared-2");
  data.workspaces.push({
    ref: wShared, hostId: "host-a", project: data.refs.pGroups, pinnedAt: null, labels: [], background: false,
    branch: "feat/shared", createdAt: "2026-01-05T00:00:00Z", lastPromptAt: null, parentAgent: null,
    indicator: "done", indicatorLabel: null, id: "ws-shared", projectId: "paseo-project-groups",
    projectDisplayName: "paseo-project-groups", name: "Shared WS", title: "Shared WS",
    status: "done", statusEnteredAt: null, archivingAt: null, diffStat: null,
  });
  data.agents.push(
    {
      ref: aShared1, hostId: "host-a", workspace: wShared, parentAgent: null, id: "ag-shared-1", workspaceId: "ws-shared",
      status: "idle", background: false, createdAt: "2026-01-05T00:00:00Z", title: "Shared Agent 1", requiresAttention: false,
    },
    {
      ref: aShared2, hostId: "host-a", workspace: wShared, parentAgent: null, id: "ag-shared-2", workspaceId: "ws-shared",
      status: "idle", background: false, createdAt: "2026-01-06T00:00:00Z", title: "Shared Agent 2", requiresAttention: false,
    },
  );

  const harness = makeHarness({
    projects: data.projects,
    workspaces: data.workspaces,
    agents: data.agents,
    groups: data.groups,
    appearance: { workspaceTitle: "branch" },
  });
  const renderer = harness.mount();
  t.after(() => harness.unmount());

  const relToggle = renderer.root.findByProps({ accessibilityLabel: "按关系", accessibilityRole: "button" });
  act(() => relToggle.props.onPress());

  const treeText = textOf(renderer.toJSON());
  assert.ok(treeText.includes("feat/reports"), "single-agent workspace shows its branch");
  assert.ok(treeText.includes("feat/perm"), "cross-host single-agent workspace shows its branch");
  assert.ok(!treeText.includes("MOM报表"), "branch replaces agent title on single-agent workspace");
  assert.ok(!treeText.includes("MOM 权限工作台"), "branch replaces agent title on cross-host single-agent workspace");
  assert.ok(treeText.includes("项目分组插件"), "single-agent workspace with branch: null keeps its title");
  assert.ok(treeText.includes("Shared Agent 1") && treeText.includes("Shared Agent 2"), "agents sharing a workspace keep their own titles");
  assert.ok(!treeText.includes("feat/shared"), "shared workspace does not replace agent titles with branch");
});

test("By relation status dots match By project: a workspace's only agent shows the workspace status", (t) => {
  const data = sampleCrossProjectData();
  // The agents look idle, but their workspaces carry Paseo's status (unread finish, needs input).
  const workspaces = data.workspaces.map((item) =>
    item.id === "ws-rep" ? { ...item, indicator: "attention" } : item.id === "ws-perm" ? { ...item, indicator: "needs_input" } : item);
  const agents = data.agents.map((item) => ({ ...item, status: "idle", requiresAttention: false }));
  const harness = makeHarness({
    projects: data.projects, workspaces, agents, groups: data.groups, activeAgent: null, activeWorkspace: null,
  });
  const renderer = harness.mount();
  t.after(() => harness.unmount());
  act(() => renderer.root.findByProps({ accessibilityLabel: "按关系", accessibilityRole: "button" }).props.onPress());

  const dotColor = (label) => {
    const row = renderer.root.findByProps({ accessibilityLabel: label, accessibilityRole: "button" });
    const dot = row.findAll((node) => node.type === "View" && node.props.style?.width === 6 && node.props.style?.height === 6);
    return dot[0]?.props.style.backgroundColor;
  };
  assert.equal(dotColor("打开MOM报表"), theme.colors.statusSuccess, "unread finish is green, as in By project");
  assert.equal(dotColor("打开MOM 权限工作台，运行中"), theme.colors.statusWarning, "needs input is orange");
  assert.equal(dotColor("打开MOM CLI"), "transparent");
});

test("always-visible rail uses deterministic family color, promotes active/hovered family, echoes ChildBadge color, and respects collapsed folds", async (t) => {
  const data = sampleCrossProjectData();
  const railMod = createLoader({ "react-native": { Platform: { OS: "web" }, View: "View" } })("client/relationship-rail.tsx");
  const expectedHex = railMod.familyColor(data.refs.aCli.key);
  assert.notEqual(expectedHex, "#E5484D", "family palette must avoid alert red");

  // Select an unrelated workspace (paseo-project-groups) with no hover.
  const harness = makeHarness({
    projects: data.projects,
    workspaces: data.workspaces,
    agents: data.agents,
    groups: data.groups,
    activeAgent: data.refs.aGroups,
    activeWorkspace: data.refs.wGroups,
  });
  const renderer = harness.mount();
  t.after(() => harness.unmount());

  await act(async () => {
    await new Promise((r) => setTimeout(r, 15));
  });

  // Rail overlay is mounted with calm default rgba family color (no container/view opacity < 1 stacking).
  const railOverlay = renderer.root.findByProps({ accessibilityElementsHidden: true, pointerEvents: "none" });
  const railViews = railOverlay.findAllByType("View");
  assert.ok(
    railViews.some((v) => v.props.style?.backgroundColor === railMod.withAlpha(expectedHex, 0.9) && v.props.style?.width === 2),
    "unrelated selection draws a visible 2px family rail",
  );
  assert.equal(
    railViews.some((v) => typeof v.props.style?.opacity === "number" && v.props.style.opacity < 1),
    false,
    "rail views must use rgba colors instead of view opacity < 1 to prevent dark joint overlap dots",
  );
  // Parent origin node (soft family-color translucent halo + solid dot) and child terminal dots both render.
  const parentHalo = railOverlay.findByProps({ testID: "rail-parent-halo" });
  const parentNode = railOverlay.findByProps({ testID: "rail-parent-node" });
  const childNodes = railOverlay.findAllByProps({ testID: "rail-child-node" });
  assert.equal(parentHalo.props.style.backgroundColor, railMod.withAlpha(expectedHex, 0.16));
  assert.notEqual(parentHalo.props.style.backgroundColor, theme.colors.surface0, "parent halo must not punch a surface0 hole on selected/highlighted rows");
  assert.equal(childNodes.length, 2);
  assert.ok(parentNode.props.style.width > childNodes[0].props.style.width, "parent node is more prominent than child dots");

  // Right-side ChildBadge echoes the same family color.
  const badge = renderer.root.findByProps({ accessibilityLabel: "2 个子 Agent", accessibilityRole: "text" });
  const forkIcon = badge.findByType("Icon");
  assert.equal(forkIcon.props.color, railMod.withAlpha(expectedHex, 0.85));

  // Hovering a member of the MOM family promotes its rail to solid 2px family color and brightens ChildBadge.
  const parentRow = renderer.root.findByProps({ accessibilityLabel: "打开MOM CLI", accessibilityRole: "button" });
  act(() => parentRow.props.onHoverIn());
  const hoveredOverlay = renderer.root.findByProps({ accessibilityElementsHidden: true, pointerEvents: "none" });
  const hoveredViews = hoveredOverlay.findAllByType("View");
  assert.ok(
    hoveredViews.some((v) => v.props.style?.backgroundColor === expectedHex && v.props.style?.width === 2),
    "hovered family rail switches to solid 2px family color",
  );
  const hoveredBadge = renderer.root.findByProps({ accessibilityLabel: "2 个子 Agent", accessibilityRole: "text" });
  assert.equal(hoveredBadge.findByType("Icon").props.color, expectedHex);
  assert.equal(hoveredBadge.props.style.backgroundColor, railMod.withAlpha(expectedHex, 0.12));
  assert.equal(harness.scrollCalls.length, 0);
  assert.equal(harness.savedLayouts.length, 0);

  // When parent project is collapsed, no rail is drawn and nothing auto-expands.
  const collapsedHarness = makeHarness({
    projects: data.projects,
    workspaces: data.workspaces,
    agents: data.agents,
    groups: data.groups,
    collapsed: [`p:${data.refs.pCli.key}`],
    activeAgent: null,
    activeWorkspace: null,
  });
  const collapsedRenderer = collapsedHarness.mount();
  t.after(() => collapsedHarness.unmount());
  await act(async () => {
    await new Promise((r) => setTimeout(r, 15));
  });
  assert.equal(
    collapsedRenderer.root.findAllByProps({ accessibilityElementsHidden: true, pointerEvents: "none" }).length,
    0,
    "collapsed parent hides rail without auto-expanding",
  );
  assert.equal(collapsedHarness.savedLayouts.length, 0);
});

test("rail geometry keeps lanes/bridges in pure surface0 gutter outside row capsules, clears pinned/narrow rows, uses non-surface0 parent halo, and protects 3-level relay corners", async (t) => {
  const load = createLoader({
    "react-native": { Platform: { OS: "web" }, View: "View" },
  });
  const {
    RAIL_BASE_X,
    LANE_STEP,
    RAIL_RADIUS,
    RAIL_ELBOW_INSET,
    MAX_LANES,
    assignLanes,
    familyColor,
    withAlpha,
    RelationshipRail,
  } = load("client/relationship-rail.tsx");

  // Geometry invariants across 1..MAX_LANES:
  // 1) radius strictly smaller than lane pitch (2x ratio -> 4px straight segment)
  // 2) every vertical lane and crossing bridge halo stays strictly left of the row highlight capsule (extra + 4)
  // 3) parent halo right edge stays strictly left of both pinned (extra + 22) and narrow (extra + 30) workspaces
  assert.ok(RAIL_RADIUS < LANE_STEP, `RAIL_RADIUS (${RAIL_RADIUS}) must be strictly smaller than LANE_STEP (${LANE_STEP})`);
  assert.ok(LANE_STEP - RAIL_RADIUS >= 4, "sufficient straight horizontal run between curve and adjacent lane");
  for (let lanes = 1; lanes <= MAX_LANES; lanes++) {
    const extra = lanes * LANE_STEP;
    const rowCapsuleLeft = extra + 4;
    const innermostLaneX = RAIL_BASE_X + (lanes - 1) * LANE_STEP;
    const maxBridgeRightEdge = innermostLaneX - 2 + (2 + 4); // stroke(2) + 2*pad(2)
    assert.ok(
      maxBridgeRightEdge <= rowCapsuleLeft,
      `lane ${lanes - 1} bridge right edge (${maxBridgeRightEdge}) must stay outside row capsule (${rowCapsuleLeft})`,
    );
    const armEnd = extra + RAIL_ELBOW_INSET - 1;
    const parentHaloRightEdge = armEnd + 9.5 / 2;
    const pinnedStart = extra + 4 + 18;
    const narrowStart = extra + 4 + 26;
    assert.ok(parentHaloRightEdge < pinnedStart, `parent halo (${parentHaloRightEdge}) must clear pinned row (${pinnedStart})`);
    assert.ok(parentHaloRightEdge < narrowStart, `parent halo (${parentHaloRightEdge}) must clear narrow row (${narrowStart})`);
  }

  // Outer-long / inner-short lane packing eliminates crossings for nested spans.
  const nested = plain(assignLanes([
    { parentKey: "short-inner", parent: 100, children: [{ key: "sc1", y: 180 }], top: 100, bottom: 180 },
    { parentKey: "long-outer", parent: 20, children: [{ key: "lc1", y: 280 }], top: 20, bottom: 280 },
  ]));
  const longLane = nested.rails.find((r) => r.parentKey === "long-outer").lane;
  const shortLane = nested.rails.find((r) => r.parentKey === "short-inner").lane;
  assert.equal(longLane, 0, "enclosing long span takes outer lane 0");
  assert.equal(shortLane, 1, "nested short span takes inner lane 1");

  // 3-level chain (A -> B -> C) sharing relay row B (y=120): neither side emits a false crossing bridge on B!
  const chainLayout = assignLanes([
    { parentKey: "chain-a", parent: 20, children: [{ key: "chain-b", y: 120 }], top: 20, bottom: 120 },
    { parentKey: "chain-b", parent: 120, children: [{ key: "chain-c", y: 220 }], top: 120, bottom: 220 },
  ]);
  assert.equal(chainLayout.laneCount, 2);
  let chainRenderer;
  act(() => {
    chainRenderer = create(React.createElement(RelationshipRail, {
      rails: chainLayout.rails,
      laneCount: chainLayout.laneCount,
      activeParentKey: "chain-b",
      theme,
    }));
  });
  t.after(() => act(() => chainRenderer.unmount()));
  assert.equal(
    chainRenderer.root.findAllByProps({ testID: "rail-bridge-halo" }).length,
    0,
    "3-level chain sharing relay row B must not emit crossing bridge halos at the shared endpoint",
  );

  // Partial overlap creates a real interior crossing: outer lane 0 arm at y=160 crosses inner lane 1 trunk [100..240].
  const crossingLayout = assignLanes([
    { parentKey: "fam-a", parent: 20, children: [{ key: "a1", y: 160 }], top: 20, bottom: 160 },
    { parentKey: "fam-b", parent: 100, children: [{ key: "b1", y: 240 }], top: 100, bottom: 240 },
  ]);
  assert.equal(crossingLayout.laneCount, 2);

  // Render with NO active family: outer arm emits an opaque `surface0` crossing bridge halo strictly outside row capsule.
  let renderer;
  act(() => {
    renderer = create(React.createElement(RelationshipRail, {
      rails: crossingLayout.rails,
      laneCount: crossingLayout.laneCount,
      activeParentKey: null,
      theme,
    }));
  });
  t.after(() => act(() => renderer.unmount()));

  const bridges = renderer.root.findAllByProps({ testID: "rail-bridge-halo" });
  assert.ok(bridges.length >= 1, "crossing arm renders opaque surface0 bridge halo over crossed vertical trunk");
  const capsuleLeft = crossingLayout.laneCount * LANE_STEP + 4;
  for (const bridge of bridges) {
    assert.equal(bridge.props.style.backgroundColor, theme.colors.surface0);
    assert.equal(bridge.props.style.opacity, undefined, "bridge halo must remain 100% opaque");
    assert.ok(
      bridge.props.style.left + bridge.props.style.width <= capsuleLeft,
      "crossing bridge halo must stay strictly inside the pure surface0 left gutter",
    );
  }

  // Render with inner family (`fam-b`) active: active family gets solid 2px on top, outer `fam-a` retains a visible 1.5px stroke.
  act(() => {
    renderer.update(React.createElement(RelationshipRail, {
      rails: crossingLayout.rails,
      laneCount: crossingLayout.laneCount,
      activeParentKey: "fam-b",
      theme,
    }));
  });
  const allViews = renderer.root.findAllByType("View");
  const colorA = familyColor("fam-a");
  const colorB = familyColor("fam-b");
  assert.ok(
    allViews.some((v) => v.props.style?.backgroundColor === colorB && v.props.style?.width === 2),
    "active family renders solid 2px trunk",
  );
  assert.ok(
    allViews.some((v) => v.props.style?.backgroundColor === withAlpha(colorA, 0.68) && v.props.style?.width === 1.5),
    "non-active family recedes to 0.68 alpha and a 1.5px stroke",
  );
  assert.ok(
    renderer.root.findAllByProps({ testID: "rail-bridge-halo" }).length >= 1,
    "active inner trunk renders opaque vertical bridge halo over dimmed outer arm",
  );
  // Active family's parent halo uses soft family tint (0.22 alpha), never surface0, and renders last on top.
  const parentHalos = renderer.root.findAllByProps({ testID: "rail-parent-halo" });
  assert.equal(parentHalos.at(-1).props.style.backgroundColor, withAlpha(colorB, 0.22));
  assert.equal(parentHalos[0].props.style.backgroundColor, withAlpha(colorA, 0.1));
  const parentNodes = renderer.root.findAllByProps({ testID: "rail-parent-node" });
  assert.equal(parentNodes.at(-1).props.style.backgroundColor, colorB, "active family renders last on top");
});

test("useRelationshipRail batches multiple families, assigns separate lanes for overlapping spans, keeps stability, and minimally scrolls", async (t) => {
  const load = createLoader({
    "react-native": { Platform: { OS: "web" }, View: "View" },
  });
  const { useRelationshipRail, RelationshipRail, LANE_STEP } = load("client/relationship-rail.tsx");

  const p1 = ref("agent", "h1", "p1");
  const c1Above = ref("agent", "h1", "c1-above");
  const c1Below = ref("agent", "h1", "c1-below");
  const p2 = ref("agent", "h1", "p2");
  const c2 = ref("agent", "h1", "c2");
  const families = [
    { parent: p1, children: [c1Above, c1Below] },
    { parent: p2, children: [c2] },
  ];

  let renders = 0;
  let hookApi;
  let useFallback = false;
  const focusCalls = [];
  const scrolled = [];

  const contentRef = {
    current: {
      measureInWindow: (cb) => cb(0, 100, 280, 600),
    },
  };
  const scrollRef = {
    current: {
      scrollTo: (opts) => scrolled.push(opts),
    },
  };

  function Harness({ activeFamilies, activeParentKey = null }) {
    renders += 1;
    hookApi = useRelationshipRail(activeFamilies, contentRef, scrollRef);
    return React.createElement(RelationshipRail, {
      rails: hookApi.rails,
      laneCount: hookApi.laneCount,
      activeParentKey,
      theme,
    });
  }

  let renderer;
  await act(async () => {
    renderer = create(React.createElement(Harness, { activeFamilies: families, activeParentKey: p2.key }));
  });
  t.after(() => act(() => renderer.unmount()));

  const makeNode = (relY, height = 28) => ({
    measureLayout: (_container, onOk, onFail) => {
      if (useFallback) return onFail();
      onOk(0, relY, 260, height);
    },
    measureInWindow: (cb) => cb(0, 100 + relY, 260, height),
    querySelector: () => ({ focus: (opts) => focusCalls.push(opts) }),
  });

  // Family 1 spans [20..188], Family 2 spans [100..228] -> overlapping spans get separate lanes (0 & 1).
  await act(async () => {
    hookApi.onViewportHeight(300);
    hookApi.onScroll(0);
    hookApi.register(p1.key, makeNode(80));
    hookApi.register(c1Above.key, makeNode(20));
    hookApi.register(c1Below.key, makeNode(160));
    hookApi.register(p2.key, makeNode(100));
    hookApi.register(c2.key, makeNode(200));
    await new Promise((r) => setTimeout(r, 15));
  });

  assert.equal(hookApi.rails.length, 2);
  assert.equal(hookApi.laneCount, 2, "overlapping families get separate vertical lanes");
  assert.equal(hookApi.gutterExtra, 2 * LANE_STEP);
  assert.notEqual(hookApi.rails[0].lane, hookApi.rails[1].lane);

  // Stability check: repeated refreshes with identical layout produce ZERO extra renders.
  const settledRenders = renders;
  await act(async () => {
    hookApi.refresh();
    await new Promise((r) => setTimeout(r, 15));
    hookApi.refresh();
    await new Promise((r) => setTimeout(r, 15));
  });
  assert.equal(renders, settledRenders, "identical measurements must not trigger re-renders");

  // Non-overlapping families share lane 0 with 1 dedicated lane gutter (keeps lane outside row capsules).
  await act(async () => {
    hookApi.register(p2.key, makeNode(240));
    hookApi.register(c2.key, makeNode(300));
    await new Promise((r) => setTimeout(r, 15));
  });
  assert.equal(hookApi.laneCount, 1, "non-overlapping families share a single lane");
  assert.equal(hookApi.gutterExtra, LANE_STEP);

  // Already-visible target in viewport [0, 300]: focus with preventScroll, NO scrollTo!
  await act(async () => {
    hookApi.revealAgent(c1Below.key, { focus: true });
    await new Promise((r) => setTimeout(r, 15));
  });
  assert.equal(scrolled.length, 0, "target already inside viewport must not scroll");
  assert.equal(focusCalls.length, 1);
  assert.equal(focusCalls[0].preventScroll, true);

  // Target below viewport [0, 300] (y=420, bottom=448): minimal scroll via measureInWindow fallback to 156.
  useFallback = true;
  await act(async () => {
    hookApi.register(c1Below.key, makeNode(420));
    hookApi.revealAgent(c1Below.key, { focus: true });
    await new Promise((r) => setTimeout(r, 15));
  });
  assert.equal(scrolled.length, 1);
  assert.equal(scrolled[0].y, 156);
  assert.equal(scrolled[0].animated, false);

  // Target above viewport [200, 500] (y=20): minimal scroll to 20 - 8 = 12.
  await act(async () => {
    hookApi.onScroll(200);
    hookApi.revealAgent(c1Above.key, { focus: true });
    await new Promise((r) => setTimeout(r, 15));
  });
  assert.equal(scrolled.length, 2);
  assert.equal(scrolled[1].y, 12);

  // Zero-height (hidden/collapsed) children exclude that family while keeping the visible family.
  await act(async () => {
    hookApi.register(c1Above.key, makeNode(20, 0));
    hookApi.register(c1Below.key, makeNode(420, 0));
    await new Promise((r) => setTimeout(r, 15));
  });
  assert.equal(hookApi.rails.length, 1);
  assert.equal(hookApi.rails[0].parentKey, p2.key);
});

test("bindSidebarKeys handles Arrow nav, group/project fold, P/[/], and ignores IME & text inputs", () => {
  const load = createLoader({ "react-native": { Platform: { OS: "web" } } });
  const { bindSidebarKeys } = load("client/web.ts");

  let handler = null;
  let focusedItem = null;
  let foldClicks = 0;
  const jumps = [];

  const groupRow = {
    getAttribute: (attr) => (attr === "aria-expanded" ? "false" : null),
    getClientRects: () => [{}],
    focus: () => { focusedItem = "group"; },
    click: () => { foldClicks += 1; },
    closest: (sel) => (sel === "[data-pg-nav]" ? groupRow : null),
  };
  const agentRow = {
    getAttribute: (attr) => (attr === "data-pg-agent" ? "h1:a1" : null),
    getClientRects: () => [{}],
    focus: () => { focusedItem = "agent"; },
    closest: (sel) => (sel === "[data-pg-nav]" ? agentRow : null),
  };
  const root = {
    addEventListener: (_type, fn) => { handler = fn; },
    removeEventListener: () => { handler = null; },
    querySelectorAll: () => [groupRow, agentRow],
  };

  const cleanup = bindSidebarKeys(root, (agent, direction) => {
    jumps.push([agent, direction]);
    return true;
  });

  const fire = (target, overrides) => {
    let prevented = false;
    handler({
      target,
      key: "",
      isComposing: false,
      defaultPrevented: false,
      altKey: false,
      ctrlKey: false,
      metaKey: false,
      shiftKey: false,
      preventDefault: () => { prevented = true; },
      stopPropagation: () => {},
      ...overrides,
    });
    return prevented;
  };

  assert.equal(fire(groupRow, { key: "ArrowDown" }), true);
  assert.equal(focusedItem, "agent");

  assert.equal(fire(groupRow, { key: "ArrowRight" }), true);
  assert.equal(foldClicks, 1);

  assert.equal(fire(agentRow, { key: "p" }), true);
  assert.equal(fire(agentRow, { key: "]" }), true);
  assert.equal(fire(agentRow, { key: "[" }), true);
  assert.deepEqual(jumps, [["h1:a1", "parent"], ["h1:a1", "next"], ["h1:a1", "previous"]]);

  // IME composition events and input fields are never intercepted.
  assert.equal(fire(agentRow, { key: "p", isComposing: true }), false);
  assert.equal(fire(agentRow, { key: "Process" }), false);
  assert.equal(fire(agentRow, { key: "p", keyCode: 229 }), false);
  const inputTarget = { closest: (sel) => (sel.includes("input") ? {} : agentRow) };
  assert.equal(fire(inputTarget, { key: "ArrowDown" }), false);
  assert.equal(jumps.length, 3);

  cleanup();
  assert.equal(handler, null);
});

test("web useRelationshipRail measures synchronously before paint with zero redundant re-renders", async (t) => {
  const load = createLoader({
    "react-native": { Platform: { OS: "web" }, View: "View" },
  });
  const { useRelationshipRail, clearLaneCountCache, LANE_STEP } = load("client/relationship-rail.tsx");
  clearLaneCountCache();

  const p1 = ref("agent", "h1", "p1");
  const c1 = ref("agent", "h1", "c1");
  const p2 = ref("agent", "h1", "p2");
  const c2 = ref("agent", "h1", "c2");
  const families = [
    { parent: p1, children: [c1] },
    { parent: p2, children: [c2] },
  ];

  // Two overlapping families -> 2 lanes (16px) so we verify real measurement, not a 1-lane fallback.
  const rects = {
    container: { top: 100, height: 600 },
    [p1.key]: { top: 120, height: 28 },
    [c1.key]: { top: 240, height: 28 },
    [p2.key]: { top: 160, height: 28 },
    [c2.key]: { top: 280, height: 28 },
  };

  let renders = 0;
  let hookApi;
  const scrollRef = { current: { scrollTo() {} } };

  function Row({ agentKey, register }) {
    const nodeRef = React.useCallback((node) => register(agentKey, node), [agentKey, register]);
    return React.createElement("View", { ref: nodeRef, testID: agentKey });
  }

  function Harness({ activeFamilies, layoutKey, visibleKeys, hasVisibleFamily = true }) {
    renders += 1;
    const contentRef = React.useRef(null);
    hookApi = useRelationshipRail(activeFamilies, contentRef, scrollRef, { layoutKey, hasVisibleFamily });
    return React.createElement(
      "View",
      { ref: contentRef, testID: "container" },
      visibleKeys.map((key) => React.createElement(Row, { key, agentKey: key, register: hookApi.register })),
    );
  }

  const createNodeMock = (element) => {
    const id = element.props?.testID;
    if (!id || !(id in rects)) return {};
    return { getBoundingClientRect: () => rects[id] };
  };

  let renderer;
  // Synchronous mount only — NO setTimeout or RAF flush.
  act(() => {
    renderer = create(
      React.createElement(Harness, {
        activeFamilies: families,
        layoutKey: "open",
        visibleKeys: [p1.key, c1.key, p2.key, c2.key],
      }),
      { createNodeMock },
    );
  });
  t.after(() => act(() => renderer.unmount()));

  assert.equal(hookApi.rails.length, 2, "web sync measurement populates rails before paint");
  assert.equal(hookApi.laneCount, 2, "web sync measurement resolves exact overlapping lane count");
  assert.equal(hookApi.gutterExtra, 2 * LANE_STEP, "web sync gutterExtra lands directly on 16px");

  // Pending register RAF was cancelled; waiting afterwards must trigger zero redundant renders.
  const rendersAfterMount = renders;
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
  assert.equal(renders, rendersAfterMount, "no redundant post-mount render after sync web layout");

  // Layout key change (folding family 2) also settles synchronously without extra renders.
  act(() => {
    renderer.update(
      React.createElement(Harness, {
        activeFamilies: families,
        layoutKey: "folded-p2",
        visibleKeys: [p1.key, c1.key],
      }),
    );
  });
  assert.equal(hookApi.rails.length, 1);
  assert.equal(hookApi.laneCount, 1);
  assert.equal(hookApi.gutterExtra, LANE_STEP);

  const rendersAfterFold = renders;
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
  assert.equal(renders, rendersAfterFold, "sync fold update triggers no redundant async render");

  // Folding all remaining visible families clears rails and gutterExtra synchronously before paint.
  act(() => {
    renderer.update(
      React.createElement(Harness, {
        activeFamilies: families,
        layoutKey: "folded-all",
        visibleKeys: [],
        hasVisibleFamily: false,
      }),
    );
  });
  assert.equal(hookApi.rails.length, 0, "folding all visible families clears rails synchronously");
  assert.equal(hookApi.laneCount, 0, "folding all visible families clears laneCount synchronously");
  assert.equal(hookApi.gutterExtra, 0, "folding all visible families clears gutterExtra synchronously");

  const rendersAfterFoldAll = renders;
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
  assert.equal(renders, rendersAfterFoldAll, "sync full-fold clear triggers no redundant async render");
});

test("native iOS remount preserves cached 2-lane gutterExtra on frame 1 before async measureLayout resolves", async (t) => {
  const load = createLoader({
    "react-native": { Platform: { OS: "ios" }, View: "View" },
  });
  const { useRelationshipRail, clearLaneCountCache, LANE_STEP } = load("client/relationship-rail.tsx");
  clearLaneCountCache();

  const p1 = ref("agent", "h1", "p1");
  const c1 = ref("agent", "h1", "c1");
  const p2 = ref("agent", "h1", "p2");
  const c2 = ref("agent", "h1", "c2");
  const families = [
    { parent: p1, children: [c1] },
    { parent: p2, children: [c2] },
  ];
  const yByKey = {
    [p1.key]: 20,
    [c1.key]: 160,
    [p2.key]: 80,
    [c2.key]: 220,
  };

  let hookApi;
  let capturedGutters = [];
  const scrollRef = { current: { scrollTo() {} } };

  function Row({ agentKey, register }) {
    const nodeRef = React.useCallback((node) => register(agentKey, node), [agentKey, register]);
    return React.createElement("View", { ref: nodeRef, testID: agentKey });
  }

  function Harness({ layoutKey = "open", hasVisibleFamily = true }) {
    const contentRef = React.useRef(null);
    hookApi = useRelationshipRail(families, contentRef, scrollRef, { layoutKey, hasVisibleFamily });
    capturedGutters.push(hookApi.gutterExtra);
    return React.createElement(
      "View",
      { ref: contentRef, testID: "container" },
      [p1.key, c1.key, p2.key, c2.key].map((key) =>
        React.createElement(Row, { key, agentKey: key, register: hookApi.register }),
      ),
    );
  }

  // Native iOS nodes only expose measureLayout (no getBoundingClientRect).
  const createNodeMock = (element) => {
    const id = element.props?.testID;
    if (id === "container") return {};
    if (id && id in yByKey) {
      return {
        measureLayout: (_container, onOk) => onOk(0, yByKey[id], 260, 28),
      };
    }
    return {};
  };

  // First mount: async measurement resolves 2 overlapping lanes (gutterExtra = 16).
  let firstRenderer;
  act(() => {
    firstRenderer = create(React.createElement(Harness), { createNodeMock });
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
  assert.equal(hookApi.rails.length, 2);
  assert.equal(hookApi.laneCount, 2);
  assert.equal(hookApi.gutterExtra, 2 * LANE_STEP);

  // Unmount (e.g. navigate to Settings).
  act(() => firstRenderer.unmount());

  // Remount (return from Settings): frame 1 immediately preserves 16px BEFORE async measureLayout runs.
  capturedGutters = [];
  let secondRenderer;
  act(() => {
    secondRenderer = create(React.createElement(Harness), { createNodeMock });
  });
  t.after(() => act(() => secondRenderer.unmount()));

  assert.equal(capturedGutters[0], 2 * LANE_STEP, "first render on remount must keep cached 16px gutter");
  assert.equal(hookApi.gutterExtra, 2 * LANE_STEP, "gutterExtra must not flash back to 0 before measureLayout");
  assert.equal(hookApi.rails.length, 0, "stale rail Y coordinates are never drawn before fresh measurement");

  // Once async measureLayout resolves, rails appear while gutterExtra stays steady at 16px.
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
  assert.equal(hookApi.rails.length, 2);
  assert.equal(hookApi.gutterExtra, 2 * LANE_STEP);
  assert.ok(capturedGutters.every((g) => g === 2 * LANE_STEP), "gutterExtra stayed 16px on every frame of remount");
});

test("native cold start reserves 1 lane when visible, stays 0 when folded, isolates cache by layoutKey, and settles to 0 on fold", async (t) => {
  const load = createLoader({
    "react-native": { Platform: { OS: "ios" }, View: "View" },
  });
  const { useRelationshipRail, clearLaneCountCache, LANE_STEP } = load("client/relationship-rail.tsx");
  clearLaneCountCache();

  const p1 = ref("agent", "h1", "p1");
  const c1 = ref("agent", "h1", "c1");
  const families = [{ parent: p1, children: [c1] }];
  const scrollRef = { current: { scrollTo() {} } };

  let hookApi;

  function Row({ agentKey, register }) {
    const nodeRef = React.useCallback((node) => register(agentKey, node), [agentKey, register]);
    return React.createElement("View", { ref: nodeRef, testID: agentKey });
  }

  function Harness({ layoutKey, hasVisibleFamily, visibleKeys }) {
    const contentRef = React.useRef(null);
    hookApi = useRelationshipRail(families, contentRef, scrollRef, { layoutKey, hasVisibleFamily });
    return React.createElement(
      "View",
      { ref: contentRef, testID: "container" },
      visibleKeys.map((key) => React.createElement(Row, { key, agentKey: key, register: hookApi.register })),
    );
  }

  const createNodeMock = (element) => {
    const id = element.props?.testID;
    if (id === p1.key) return { measureLayout: (_c, onOk) => onOk(0, 20, 260, 28) };
    if (id === c1.key) return { measureLayout: (_c, onOk) => onOk(0, 80, 260, 28) };
    return {};
  };

  // 1) Empty cache + hasVisibleFamily: true -> frame 1 reserves LANE_STEP (8px).
  let openRenderer;
  act(() => {
    openRenderer = create(
      React.createElement(Harness, {
        layoutKey: "open",
        hasVisibleFamily: true,
        visibleKeys: [p1.key, c1.key],
      }),
      { createNodeMock },
    );
  });
  t.after(() => act(() => openRenderer.unmount()));
  assert.equal(hookApi.gutterExtra, LANE_STEP, "cold start with visible family reserves 8px on frame 1");

  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
  assert.equal(hookApi.rails.length, 1);
  assert.equal(hookApi.gutterExtra, LANE_STEP);

  // 2) Fresh mount with different layoutKey ("folded") + hasVisibleFamily: false -> cache does NOT leak from "open".
  let foldedRenderer;
  act(() => {
    foldedRenderer = create(
      React.createElement(Harness, {
        layoutKey: "folded",
        hasVisibleFamily: false,
        visibleKeys: [],
      }),
      { createNodeMock },
    );
  });
  t.after(() => act(() => foldedRenderer.unmount()));
  assert.equal(hookApi.gutterExtra, 0, "folded mount with empty/different layoutKey stays 0 on frame 1");

  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
  assert.equal(hookApi.gutterExtra, 0);
  assert.equal(hookApi.rails.length, 0);

  // 3) Folding in place changes layoutKey and settles back to 0 after async measurement.
  act(() => {
    openRenderer.update(
      React.createElement(Harness, {
        layoutKey: "folded-after-open",
        hasVisibleFamily: false,
        visibleKeys: [],
      }),
    );
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
  assert.equal(hookApi.laneCount, 0);
  assert.equal(hookApi.gutterExtra, 0, "in-place fold settles back to 0 after measurement");
  assert.equal(hookApi.rails.length, 0);

  // 4) Cold start where hasVisibleFamily was optimistic (true) but measured rows have height 0 -> settles to 0.
  clearLaneCountCache();
  let zeroHeightRenderer;
  act(() => {
    zeroHeightRenderer = create(
      React.createElement(Harness, {
        layoutKey: "zero-height",
        hasVisibleFamily: true,
        visibleKeys: [p1.key, c1.key],
      }),
      {
        createNodeMock: (element) =>
          element.props?.testID === "container"
            ? {}
            : { measureLayout: (_c, onOk) => onOk(0, 20, 260, 0) },
      },
    );
  });
  t.after(() => act(() => zeroHeightRenderer.unmount()));
  assert.equal(hookApi.gutterExtra, LANE_STEP);
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
  assert.equal(hookApi.gutterExtra, 0, "optimistic cold reservation settles to 0 when measured layout is empty");
});

test("GroupsView applies accurate first-frame paddingLeft for unfolded, collapsed, and pinned workspaces", async (t) => {
  const data = sampleCrossProjectData();
  const contentPaddingLeft = (renderer) => {
    const contentView = renderer.root.findByType("ScrollView").children[0];
    return flattenStyle(contentView.props.style).paddingLeft ?? 0;
  };

  // 1) Web with sync DOM rects: unfolded family paints with paddingLeft=8 and rail immediately on frame 1 (no wait).
  const webOpen = makeHarness({
    platform: "web",
    syncRect: true,
    projects: data.projects,
    workspaces: data.workspaces,
    agents: data.agents,
    groups: data.groups,
  });
  const webOpenRenderer = webOpen.mount();
  t.after(() => webOpen.unmount());
  assert.equal(contentPaddingLeft(webOpenRenderer), 8, "web unfolded sidebar gets 8px paddingLeft synchronously");
  assert.equal(
    webOpenRenderer.root.findAllByProps({ accessibilityElementsHidden: true, pointerEvents: "none" }).length,
    1,
    "web unfolded sidebar mounts RelationshipRail on frame 1",
  );

  // 2) Native iOS cold start: unfolded family reserves paddingLeft=8 immediately before async measureLayout.
  const iosOpen = makeHarness({
    platform: "ios",
    projects: data.projects,
    workspaces: data.workspaces,
    agents: data.agents,
    groups: data.groups,
  });
  const iosOpenRenderer = iosOpen.mount();
  t.after(() => iosOpen.unmount());
  assert.equal(contentPaddingLeft(iosOpenRenderer), 8, "iOS unfolded sidebar reserves 8px paddingLeft on frame 1");
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
  assert.equal(contentPaddingLeft(iosOpenRenderer), 8);

  // 3) Collapsed group hides the whole family -> paddingLeft stays 0 on frame 1 and after settle.
  const collapsedGroup = makeHarness({
    platform: "ios",
    projects: data.projects,
    workspaces: data.workspaces,
    agents: data.agents,
    groups: data.groups,
    collapsed: ["g:mom"],
  });
  const collapsedGroupRenderer = collapsedGroup.mount();
  t.after(() => collapsedGroup.unmount());
  assert.equal(contentPaddingLeft(collapsedGroupRenderer), 0, "collapsed group keeps 0 paddingLeft on frame 1");
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
  assert.equal(contentPaddingLeft(collapsedGroupRenderer), 0);

  // 4) Collapsed parent project hides the family -> paddingLeft stays 0 on frame 1 and after settle.
  const collapsedProject = makeHarness({
    platform: "web",
    syncRect: true,
    projects: data.projects,
    workspaces: data.workspaces,
    agents: data.agents,
    groups: data.groups,
    collapsed: [`p:${data.refs.pCli.key}`],
  });
  const collapsedProjectRenderer = collapsedProject.mount();
  t.after(() => collapsedProject.unmount());
  assert.equal(contentPaddingLeft(collapsedProjectRenderer), 0, "collapsed parent project keeps 0 paddingLeft");

  // 5) Pinned parent & child workspaces stay visible even when their group & projects are collapsed -> paddingLeft=8!
  const pinnedWorkspaces = data.workspaces.map((ws) =>
    ws.id === "ws-cli" || ws.id === "ws-rep" ? { ...ws, pinnedAt: "2026-01-01T00:00:00Z" } : ws,
  );
  const pinnedCollapsed = makeHarness({
    platform: "ios",
    projects: data.projects,
    workspaces: pinnedWorkspaces,
    agents: data.agents,
    groups: data.groups,
    collapsed: ["g:mom", `p:${data.refs.pCli.key}`, `p:${data.refs.pRep.key}`],
  });
  const pinnedRenderer = pinnedCollapsed.mount();
  t.after(() => pinnedCollapsed.unmount());
  assert.equal(
    contentPaddingLeft(pinnedRenderer),
    8,
    "pinned parent & child workspaces still reserve 8px paddingLeft when their group/projects are collapsed",
  );
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
  assert.equal(contentPaddingLeft(pinnedRenderer), 8);
  assert.equal(
    pinnedRenderer.root.findAllByProps({ accessibilityElementsHidden: true, pointerEvents: "none" }).length,
    1,
    "pinned family still renders rail while its group/projects stay collapsed",
  );

  // 6) Only parent pinned while all children are inside collapsed group -> no visible child -> paddingLeft stays 0.
  const parentOnlyPinned = data.workspaces.map((ws) =>
    ws.id === "ws-cli" ? { ...ws, pinnedAt: "2026-01-01T00:00:00Z" } : ws,
  );
  const halfPinned = makeHarness({
    platform: "ios",
    projects: data.projects,
    workspaces: parentOnlyPinned,
    agents: data.agents,
    groups: data.groups,
    collapsed: ["g:mom"],
  });
  const halfPinnedRenderer = halfPinned.mount();
  t.after(() => halfPinned.unmount());
  assert.equal(
    contentPaddingLeft(halfPinnedRenderer),
    0,
    "pinned parent with all children folded keeps 0 paddingLeft on frame 1",
  );
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
  assert.equal(contentPaddingLeft(halfPinnedRenderer), 0);
});

test("web RetainedPanel display:none hide and restore preserves rail, gutterExtra, and cache without 0->8 jitter", async (t) => {
  const load = createLoader({
    "react-native": { Platform: { OS: "web" }, View: "View" },
  });
  const { useRelationshipRail, clearLaneCountCache, LANE_STEP } = load("client/relationship-rail.tsx");
  clearLaneCountCache();

  const p1 = ref("agent", "h1", "p1");
  const c1 = ref("agent", "h1", "c1");
  const families = [{ parent: p1, children: [c1] }];
  const scrollRef = { current: { scrollTo() {} } };

  let hidden = false;
  let yShift = 0;
  const rectOf = (id) => {
    if (hidden) return { top: 0, width: 0, height: 0 };
    if (id === "container") return { top: 100, width: 260, height: 600 };
    if (id === p1.key) return { top: 120 + yShift, width: 260, height: 28 };
    if (id === c1.key) return { top: 184 + yShift, width: 260, height: 28 };
    return { top: 0, width: 0, height: 0 };
  };

  let hookApi;
  const capturedGutters = [];

  function Row({ agentKey, register }) {
    const nodeRef = React.useCallback((node) => register(agentKey, node), [agentKey, register]);
    return React.createElement("View", { ref: nodeRef, testID: agentKey });
  }

  function Harness({ layoutKey = "open", hasVisibleFamily = true }) {
    const contentRef = React.useRef(null);
    hookApi = useRelationshipRail(families, contentRef, scrollRef, { layoutKey, hasVisibleFamily });
    capturedGutters.push(hookApi.gutterExtra);
    return React.createElement(
      "View",
      { ref: contentRef, testID: "container" },
      [p1.key, c1.key].map((key) => React.createElement(Row, { key, agentKey: key, register: hookApi.register })),
    );
  }

  const createNodeMock = (element) => {
    const id = element.props?.testID;
    if (!id) return {};
    return { getBoundingClientRect: () => rectOf(id) };
  };

  let renderer;
  act(() => {
    renderer = create(React.createElement(Harness, { layoutKey: "open" }), { createNodeMock });
  });
  t.after(() => act(() => renderer.unmount()));

  assert.equal(hookApi.rails.length, 1);
  assert.equal(hookApi.laneCount, 1);
  assert.equal(hookApi.gutterExtra, LANE_STEP);
  assert.equal(hookApi.rails[0].parent, 34);
  assert.equal(hookApi.rails[0].children[0].y, 98);

  // Simulate Paseo RetainedPanel switching to Settings (`display: none`): 0x0 rects + onContentLayout(0, 0) + refresh.
  hidden = true;
  act(() => {
    hookApi.onContentLayout(0, 0);
    hookApi.refresh();
  });
  // Even a layoutKey update while hidden must NOT clear the retained rail or poison the cache.
  act(() => {
    renderer.update(React.createElement(Harness, { layoutKey: "open-while-hidden" }));
    hookApi.refresh();
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });

  assert.equal(hookApi.rails.length, 1, "display:none must preserve measured rails");
  assert.equal(hookApi.laneCount, 1, "display:none must preserve measured laneCount");
  assert.equal(hookApi.gutterExtra, LANE_STEP, "display:none must never reset gutterExtra to 0");

  // Confirm laneCountCache was NOT poisoned with 0 for the original layoutKey.
  let probeApi;
  function CacheProbe() {
    const emptyRef = React.useRef(null);
    probeApi = useRelationshipRail(families, emptyRef, scrollRef, { layoutKey: "open" });
    return null;
  }
  let probeRenderer;
  act(() => {
    probeRenderer = create(React.createElement(CacheProbe));
  });
  t.after(() => act(() => probeRenderer.unmount()));
  assert.equal(probeApi.gutterExtra, LANE_STEP, "laneCountCache must retain 1 lane (not poisoned to 0)");

  // Return from Settings: restore visible rects with a slight Y shift and fire onContentLayout(260, 600).
  hidden = false;
  yShift = 12;
  act(() => {
    hookApi.onContentLayout(260, 600);
  });

  assert.equal(hookApi.rails.length, 1);
  assert.equal(hookApi.laneCount, 1);
  assert.equal(hookApi.gutterExtra, LANE_STEP);
  assert.equal(hookApi.rails[0].parent, 46, "restoring visibility synchronously updates shifted parent Y");
  assert.equal(hookApi.rails[0].children[0].y, 110, "restoring visibility synchronously updates shifted child Y");
  assert.ok(
    capturedGutters.every((value) => value === LANE_STEP),
    `gutterExtra must stay ${LANE_STEP} across hide/restore without 0->8 jitter (saw ${capturedGutters.join(",")})`,
  );
});

test("native iOS RetainedPanel display:none hide and restore preserves rail, gutterExtra, and cache", async (t) => {
  const load = createLoader({
    "react-native": { Platform: { OS: "ios" }, View: "View" },
  });
  const { useRelationshipRail, clearLaneCountCache, LANE_STEP } = load("client/relationship-rail.tsx");
  clearLaneCountCache();

  const p1 = ref("agent", "h1", "p1");
  const c1 = ref("agent", "h1", "c1");
  const families = [{ parent: p1, children: [c1] }];
  const scrollRef = { current: { scrollTo() {} } };

  let hidden = false;
  let yShift = 0;
  let hookApi;
  const capturedGutters = [];

  function Row({ agentKey, register }) {
    const nodeRef = React.useCallback((node) => register(agentKey, node), [agentKey, register]);
    return React.createElement("View", { ref: nodeRef, testID: agentKey });
  }

  function Harness({ layoutKey = "ios-open", hasVisibleFamily = true }) {
    const contentRef = React.useRef(null);
    hookApi = useRelationshipRail(families, contentRef, scrollRef, { layoutKey, hasVisibleFamily });
    capturedGutters.push(hookApi.gutterExtra);
    return React.createElement(
      "View",
      { ref: contentRef, testID: "container" },
      [p1.key, c1.key].map((key) => React.createElement(Row, { key, agentKey: key, register: hookApi.register })),
    );
  }

  const createNodeMock = (element) => {
    const id = element.props?.testID;
    if (id === "container") {
      return {
        measureInWindow: (cb) => (hidden ? cb(0, 0, 0, 0) : cb(0, 100, 260, 600)),
      };
    }
    if (id === p1.key) {
      return {
        measureLayout: (_c, onOk) => (hidden ? onOk(0, 0, 0, 0) : onOk(0, 20 + yShift, 260, 28)),
        measureInWindow: (cb) => (hidden ? cb(0, 0, 0, 0) : cb(0, 120 + yShift, 260, 28)),
      };
    }
    if (id === c1.key) {
      return {
        measureLayout: (_c, onOk) => (hidden ? onOk(0, 0, 0, 0) : onOk(0, 84 + yShift, 260, 28)),
        measureInWindow: (cb) => (hidden ? cb(0, 0, 0, 0) : cb(0, 184 + yShift, 260, 28)),
      };
    }
    return {};
  };

  let renderer;
  act(() => {
    renderer = create(React.createElement(Harness), { createNodeMock });
  });
  t.after(() => act(() => renderer.unmount()));

  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
  assert.equal(hookApi.rails.length, 1);
  assert.equal(hookApi.gutterExtra, LANE_STEP);
  assert.equal(hookApi.rails[0].parent, 34);

  // Hide 1: measureInWindow returns 0x0 even before onContentLayout(0, 0) arrives.
  hidden = true;
  await act(async () => {
    hookApi.refresh();
    await new Promise((r) => setTimeout(r, 20));
  });
  assert.equal(hookApi.rails.length, 1, "iOS measureInWindow 0x0 must preserve rails");
  assert.equal(hookApi.gutterExtra, LANE_STEP, "iOS measureInWindow 0x0 must preserve gutterExtra");

  // Hide 2: onContentLayout(0, 0) + subsequent refresh while hidden.
  await act(async () => {
    hookApi.onContentLayout(0, 0);
    hookApi.refresh();
    await new Promise((r) => setTimeout(r, 20));
  });
  assert.equal(hookApi.rails.length, 1, "iOS onContentLayout(0, 0) must preserve rails");
  assert.equal(hookApi.gutterExtra, LANE_STEP, "iOS onContentLayout(0, 0) must preserve gutterExtra");

  // Confirm cache was not overwritten with 0 while hidden.
  let probeApi;
  function CacheProbe() {
    const emptyRef = React.useRef(null);
    probeApi = useRelationshipRail(families, emptyRef, scrollRef, { layoutKey: "ios-open" });
    return null;
  }
  let probeRenderer;
  act(() => {
    probeRenderer = create(React.createElement(CacheProbe));
  });
  t.after(() => act(() => probeRenderer.unmount()));
  assert.equal(probeApi.gutterExtra, LANE_STEP, "iOS laneCountCache must not be poisoned to 0 when hidden");

  // Restore visible with shifted Y -> stable gutterExtra and updated coordinates.
  hidden = false;
  yShift = 16;
  await act(async () => {
    hookApi.onContentLayout(260, 600);
    await new Promise((r) => setTimeout(r, 20));
  });
  assert.equal(hookApi.rails.length, 1);
  assert.equal(hookApi.gutterExtra, LANE_STEP);
  assert.equal(hookApi.rails[0].parent, 50);
  assert.equal(hookApi.rails[0].children[0].y, 114);
  assert.ok(
    capturedGutters.every((value) => value === LANE_STEP),
    `iOS gutterExtra must stay ${LANE_STEP} throughout hide/restore (saw ${capturedGutters.join(",")})`,
  );
});

test("loading state with contentRef.current === null never poisons measured state or laneCountCache", async (t) => {
  const load = createLoader({
    "react-native": { Platform: { OS: "ios" }, View: "View" },
  });
  const { useRelationshipRail, clearLaneCountCache, LANE_STEP } = load("client/relationship-rail.tsx");
  clearLaneCountCache();

  const p1 = ref("agent", "h1", "p1");
  const c1 = ref("agent", "h1", "c1");
  const families = [{ parent: p1, children: [c1] }];
  const scrollRef = { current: { scrollTo() {} } };

  let hookApi;

  function Row({ agentKey, register }) {
    const nodeRef = React.useCallback((node) => register(agentKey, node), [agentKey, register]);
    return React.createElement("View", { ref: nodeRef, testID: agentKey });
  }

  function Harness({ loading, layoutKey }) {
    const contentRef = React.useRef(null);
    hookApi = useRelationshipRail(families, contentRef, scrollRef, {
      layoutKey,
      hasVisibleFamily: true,
    });
    if (loading) return React.createElement("View", { testID: "loading" });
    return React.createElement(
      "View",
      { ref: contentRef, testID: "container" },
      [p1.key, c1.key].map((key) => React.createElement(Row, { key, agentKey: key, register: hookApi.register })),
    );
  }

  const createNodeMock = (element) => {
    const id = element.props?.testID;
    if (id === "container") return { measureInWindow: (cb) => cb(0, 100, 260, 600) };
    if (id === p1.key) return { measureLayout: (_c, onOk) => onOk(0, 20, 260, 28) };
    if (id === c1.key) return { measureLayout: (_c, onOk) => onOk(0, 84, 260, 28) };
    return {};
  };

  let renderer;
  act(() => {
    renderer = create(React.createElement(Harness, { loading: true, layoutKey: "0|open" }), { createNodeMock });
  });
  t.after(() => act(() => renderer.unmount()));

  // Let async refresh finish while contentRef.current is still null.
  await act(async () => {
    hookApi.refresh();
    await new Promise((r) => setTimeout(r, 20));
  });
  assert.equal(hookApi.gutterExtra, LANE_STEP, "loading state must keep reserved 8px instead of dropping to 0");
  assert.equal(hookApi.rails.length, 0);

  // Confirm cache was not poisoned with 0 for the loading layoutKey.
  let probeApi;
  function Probe() {
    const emptyRef = React.useRef(null);
    probeApi = useRelationshipRail(families, emptyRef, scrollRef, {
      layoutKey: "0|open",
      hasVisibleFamily: true,
    });
    return null;
  }
  let probeRenderer;
  act(() => {
    probeRenderer = create(React.createElement(Probe));
  });
  t.after(() => act(() => probeRenderer.unmount()));
  assert.equal(probeApi.gutterExtra, LANE_STEP, "cache must not have 0 written during loading");

  // Once container & rows mount, measurement computes real rails cleanly.
  act(() => {
    renderer.update(React.createElement(Harness, { loading: false, layoutKey: "1|open" }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
  assert.equal(hookApi.rails.length, 1);
  assert.equal(hookApi.laneCount, 1);
  assert.equal(hookApi.gutterExtra, LANE_STEP);
});

test("visible container folding all families still clears rails and gutterExtra immediately", async (t) => {
  const load = createLoader({
    "react-native": { Platform: { OS: "web" }, View: "View" },
  });
  const { useRelationshipRail, clearLaneCountCache, LANE_STEP } = load("client/relationship-rail.tsx");
  clearLaneCountCache();

  const p1 = ref("agent", "h1", "p1");
  const c1 = ref("agent", "h1", "c1");
  const families = [{ parent: p1, children: [c1] }];
  const scrollRef = { current: { scrollTo() {} } };

  let hookApi;

  function Row({ agentKey, register }) {
    const nodeRef = React.useCallback((node) => register(agentKey, node), [agentKey, register]);
    return React.createElement("View", { ref: nodeRef, testID: agentKey });
  }

  function Harness({ layoutKey, hasVisibleFamily, visibleKeys }) {
    const contentRef = React.useRef(null);
    hookApi = useRelationshipRail(families, contentRef, scrollRef, { layoutKey, hasVisibleFamily });
    return React.createElement(
      "View",
      { ref: contentRef, testID: "container" },
      visibleKeys.map((key) => React.createElement(Row, { key, agentKey: key, register: hookApi.register })),
    );
  }

  const createNodeMock = (element) => {
    const id = element.props?.testID;
    if (id === "container") return { getBoundingClientRect: () => ({ top: 100, width: 260, height: 80 }) };
    if (id === p1.key) return { getBoundingClientRect: () => ({ top: 112, width: 260, height: 28 }) };
    if (id === c1.key) return { getBoundingClientRect: () => ({ top: 148, width: 260, height: 28 }) };
    return {};
  };

  let renderer;
  act(() => {
    renderer = create(
      React.createElement(Harness, {
        layoutKey: "open",
        hasVisibleFamily: true,
        visibleKeys: [p1.key, c1.key],
      }),
      { createNodeMock },
    );
  });
  t.after(() => act(() => renderer.unmount()));
  assert.equal(hookApi.rails.length, 1);
  assert.equal(hookApi.gutterExtra, LANE_STEP);

  // Container remains visibly sized (260x80), while user folds all families.
  act(() => {
    renderer.update(
      React.createElement(Harness, {
        layoutKey: "folded-all",
        hasVisibleFamily: false,
        visibleKeys: [],
      }),
    );
  });
  assert.equal(hookApi.rails.length, 0, "visible full fold clears rails synchronously");
  assert.equal(hookApi.laneCount, 0, "visible full fold clears laneCount synchronously");
  assert.equal(hookApi.gutterExtra, 0, "visible full fold clears gutterExtra synchronously");
});

test("in-workspace subagent tabs (including 2-level tabs) keep cross-workspace children linked to root and preserve highlight when tab is focused", (t) => {
  const load = createLoader();
  const model = load("client/relationship-model.ts");

  const p1 = ref("project", "host-a", "proj-main");
  const p2 = ref("project", "host-a", "proj-worker");
  const w1 = ref("workspace", "host-a", "ws-main");
  const w2 = ref("workspace", "host-a", "ws-w1");
  const w3 = ref("workspace", "host-a", "ws-w2");
  const wCycle = ref("workspace", "host-a", "ws-cycle");

  const aRoot = ref("agent", "host-a", "ag-root");
  const aOtherRoot = ref("agent", "host-a", "ag-other-root");
  const aTab1 = ref("agent", "host-a", "ag-tab-1");
  const aTab2 = ref("agent", "host-a", "ag-tab-2");
  const aWorker1 = ref("agent", "host-a", "ag-worker-1");
  const aWorker2 = ref("agent", "host-a", "ag-worker-2");
  const aCyc1 = ref("agent", "host-a", "ag-cyc-1");
  const aCyc2 = ref("agent", "host-a", "ag-cyc-2");

  const rel = model.agentRelationships([
    { key: `w:${w1.key}`, items: [aRoot, aOtherRoot, aTab1, aTab2] },
    { key: `w:${w2.key}`, items: [aWorker1] },
    { key: `w:${w3.key}`, items: [aWorker2] },
    { key: `w:${wCycle.key}`, items: [aCyc1, aCyc2] },
    { key: `a:${aRoot.key}`, items: [aTab1] },
    { key: `a:${aTab1.key}`, items: [aTab2, aWorker1] },
    { key: `a:${aTab2.key}`, items: [aWorker2] },
    // Same-workspace cycle must terminate safely without dropping all agents.
    { key: `a:${aCyc1.key}`, items: [aCyc2] },
    { key: `a:${aCyc2.key}`, items: [aCyc1] },
  ]);

  assert.equal(rel.agents.has(aTab1.key), false, "1st-level same-workspace tab is excluded");
  assert.equal(rel.agents.has(aTab2.key), false, "2nd-level same-workspace tab is excluded");
  assert.equal(rel.rootOf.get(aTab1.key)?.key, aRoot.key, "rootOf resolves 1st-level tab to root");
  assert.equal(rel.rootOf.get(aTab2.key)?.key, aRoot.key, "rootOf resolves 2nd-level tab to root");
  assert.equal(rel.parents.get(aWorker1.key)?.key, aRoot.key, "cross-workspace child of tab1 links to visible root");
  assert.equal(rel.parents.get(aWorker2.key)?.key, aRoot.key, "cross-workspace child of tab2 links to visible root");
  assert.deepEqual(
    plain(rel.children.get(aRoot.key)).map((a) => a.id),
    ["ag-worker-1", "ag-worker-2"],
  );
  assert.equal(model.activeFamily(rel, aTab2.key)?.parent.key, aRoot.key, "activeFamily resolves hidden 2nd-level tab");
  assert.ok(rel.agents.has(aCyc1.key) && rel.agents.has(aCyc2.key), "same-workspace cycle never hides agents");

  // The local tab still highlights the workspace rail. The full tree selects the actual tab.
  const harness = makeHarness({
    platform: "web",
    syncRect: true,
    projects: [
      { ref: p1, hostId: "host-a", displayName: "proj-main", iconRevision: null },
      { ref: p2, hostId: "host-a", displayName: "proj-worker", iconRevision: null },
    ],
    workspaces: [
      {
        ref: w1, hostId: "host-a", project: p1, pinnedAt: null, labels: [], background: false,
        branch: "main", createdAt: "2026-01-01T00:00:00Z", lastPromptAt: null, parentAgent: null,
        indicator: "done", indicatorLabel: null, id: "ws-main", projectId: "proj-main",
        projectDisplayName: "proj-main", name: "Main WS", title: "Main WS", status: "done",
        statusEnteredAt: null, archivingAt: null, diffStat: null,
      },
      {
        ref: w2, hostId: "host-a", project: p2, pinnedAt: null, labels: [], background: false,
        branch: "feat/w1", createdAt: "2026-01-02T00:00:00Z", lastPromptAt: null, parentAgent: aTab1,
        indicator: "done", indicatorLabel: null, id: "ws-w1", projectId: "proj-worker",
        projectDisplayName: "proj-worker", name: "Worker 1", title: "Worker 1", status: "done",
        statusEnteredAt: null, archivingAt: null, diffStat: null,
      },
      {
        ref: w3, hostId: "host-a", project: p2, pinnedAt: null, labels: [], background: false,
        branch: "feat/w2", createdAt: "2026-01-03T00:00:00Z", lastPromptAt: null, parentAgent: aTab2,
        indicator: "done", indicatorLabel: null, id: "ws-w2", projectId: "proj-worker",
        projectDisplayName: "proj-worker", name: "Worker 2", title: "Worker 2", status: "done",
        statusEnteredAt: null, archivingAt: null, diffStat: null,
      },
    ],
    agents: [
      { ref: aRoot, hostId: "host-a", workspace: w1, parentAgent: null, id: "ag-root", workspaceId: "ws-main", status: "idle", background: false, createdAt: "2026-01-01T00:00:00Z", title: "Main Root", requiresAttention: false },
      { ref: aOtherRoot, hostId: "host-a", workspace: w1, parentAgent: null, id: "ag-other-root", workspaceId: "ws-main", status: "idle", background: false, createdAt: "2026-01-01T00:01:00Z", title: "Other Root", requiresAttention: false },
      { ref: aTab1, hostId: "host-a", workspace: w1, parentAgent: aRoot, id: "ag-tab-1", workspaceId: "ws-main", status: "idle", background: false, createdAt: "2026-01-01T00:02:00Z", title: "Tab 1", requiresAttention: false },
      { ref: aTab2, hostId: "host-a", workspace: w1, parentAgent: aTab1, id: "ag-tab-2", workspaceId: "ws-main", status: "running", background: false, createdAt: "2026-01-01T00:03:00Z", title: "Tab 2", requiresAttention: false },
      { ref: aWorker1, hostId: "host-a", workspace: w2, parentAgent: aTab1, id: "ag-worker-1", workspaceId: "ws-w1", status: "idle", background: false, createdAt: "2026-01-02T00:00:00Z", title: "Worker 1", requiresAttention: false },
      { ref: aWorker2, hostId: "host-a", workspace: w3, parentAgent: aTab2, id: "ag-worker-2", workspaceId: "ws-w2", status: "idle", background: false, createdAt: "2026-01-03T00:00:00Z", title: "Worker 2", requiresAttention: false },
    ],
    groups: [{ id: "g1", name: "Work", projects: [p1.key, p2.key] }],
    activeAgent: aTab2,
    activeWorkspace: w1,
  });
  const renderer = harness.mount();
  t.after(() => harness.unmount());

  const badge = renderer.root.findByProps({ accessibilityLabel: "2 个子 Agent", accessibilityRole: "text" });
  assert.equal(textOf(badge), "2 子");
  const worker2Row = renderer.root.findByProps({ accessibilityLabel: "打开Worker 2", accessibilityRole: "button" });
  assert.equal(flattenStyle(worker2Row.props.style).backgroundColor, theme.colors.surface1, "family child stays highlighted when a local tab is focused");
  const railOverlay = renderer.root.findByProps({ accessibilityElementsHidden: true, pointerEvents: "none" });
  assert.equal(railOverlay.findAllByProps({ testID: "rail-child-node" }).length, 2, "both tab-spawned workers render rail dots");

  // Switch to By relation: keep the direct parent even across workspace boundaries.
  act(() => renderer.root.findByProps({ accessibilityLabel: "按关系", accessibilityRole: "button" }).props.onPress());
  const mainRootRow = renderer.root.findByProps({ accessibilityLabel: "打开Main Root", accessibilityRole: "button" });
  const otherRootRow = renderer.root.findByProps({ accessibilityLabel: "打开Other Root", accessibilityRole: "button" });
  assert.equal(mainRootRow.props.accessibilityState.selected, false);
  const selected = renderer.root.findByProps({ accessibilityLabel: "打开Tab 2", accessibilityRole: "button" });
  assert.equal(selected.props.accessibilityState.selected, true);
  act(() => { assert.ok(harness.fireKeyOnAgent(aWorker2.key, "p")); });
  assert.deepEqual(harness.openedAgents, [aTab2]);
  assert.equal(otherRootRow.props.accessibilityState.selected, false);
});

test("multi-root workspace registers all related root keys, scopes child badge to primary family, and draws rails for every family", (t) => {
  const p1 = ref("project", "host-a", "proj-hub");
  const p2 = ref("project", "host-a", "proj-spokes");
  const wHub = ref("workspace", "host-a", "ws-hub");
  const wChildA = ref("workspace", "host-a", "ws-child-a");
  const wChildB1 = ref("workspace", "host-a", "ws-child-b1");
  const wChildB2 = ref("workspace", "host-a", "ws-child-b2");

  const aRootA = ref("agent", "host-a", "ag-root-a");
  const aRootB = ref("agent", "host-a", "ag-root-b");
  const aTabOfB = ref("agent", "host-a", "ag-tab-b");
  const aChildA = ref("agent", "host-a", "ag-child-a");
  const aChildB1 = ref("agent", "host-a", "ag-child-b1");
  const aChildB2 = ref("agent", "host-a", "ag-child-b2");

  const harness = makeHarness({
    platform: "web",
    syncRect: true,
    projects: [
      { ref: p1, hostId: "host-a", displayName: "proj-hub", iconRevision: null },
      { ref: p2, hostId: "host-a", displayName: "proj-spokes", iconRevision: null },
    ],
    workspaces: [
      {
        ref: wHub, hostId: "host-a", project: p1, pinnedAt: null, labels: [], background: false,
        branch: "main", createdAt: "2026-01-01T00:00:00Z", lastPromptAt: null, parentAgent: null,
        indicator: "done", indicatorLabel: null, id: "ws-hub", projectId: "proj-hub",
        projectDisplayName: "proj-hub", name: "Hub WS", title: "Hub WS", status: "done",
        statusEnteredAt: null, archivingAt: null, diffStat: null,
      },
      {
        ref: wChildA, hostId: "host-a", project: p2, pinnedAt: null, labels: [], background: false,
        branch: "feat/a", createdAt: "2026-01-02T00:00:00Z", lastPromptAt: null, parentAgent: aRootA,
        indicator: "done", indicatorLabel: null, id: "ws-child-a", projectId: "proj-spokes",
        projectDisplayName: "proj-spokes", name: "Child A", title: "Child A", status: "done",
        statusEnteredAt: null, archivingAt: null, diffStat: null,
      },
      {
        ref: wChildB1, hostId: "host-a", project: p2, pinnedAt: null, labels: [], background: false,
        branch: "feat/b1", createdAt: "2026-01-03T00:00:00Z", lastPromptAt: null, parentAgent: aRootB,
        indicator: "done", indicatorLabel: null, id: "ws-child-b1", projectId: "proj-spokes",
        projectDisplayName: "proj-spokes", name: "Child B1", title: "Child B1", status: "done",
        statusEnteredAt: null, archivingAt: null, diffStat: null,
      },
      {
        ref: wChildB2, hostId: "host-a", project: p2, pinnedAt: null, labels: [], background: false,
        branch: "feat/b2", createdAt: "2026-01-04T00:00:00Z", lastPromptAt: null, parentAgent: aTabOfB,
        indicator: "done", indicatorLabel: null, id: "ws-child-b2", projectId: "proj-spokes",
        projectDisplayName: "proj-spokes", name: "Child B2", title: "Child B2", status: "done",
        statusEnteredAt: null, archivingAt: null, diffStat: null,
      },
    ],
    agents: [
      { ref: aRootA, hostId: "host-a", workspace: wHub, parentAgent: null, id: "ag-root-a", workspaceId: "ws-hub", status: "idle", background: false, createdAt: "2026-01-01T00:00:00Z", title: "Root A", requiresAttention: false },
      { ref: aRootB, hostId: "host-a", workspace: wHub, parentAgent: null, id: "ag-root-b", workspaceId: "ws-hub", status: "idle", background: false, createdAt: "2026-01-01T00:01:00Z", title: "Root B", requiresAttention: false },
      { ref: aTabOfB, hostId: "host-a", workspace: wHub, parentAgent: aRootB, id: "ag-tab-b", workspaceId: "ws-hub", status: "idle", background: false, createdAt: "2026-01-01T00:02:00Z", title: "Tab B", requiresAttention: false },
      { ref: aChildA, hostId: "host-a", workspace: wChildA, parentAgent: aRootA, id: "ag-child-a", workspaceId: "ws-child-a", status: "idle", background: false, createdAt: "2026-01-02T00:00:00Z", title: "Child A", requiresAttention: false },
      { ref: aChildB1, hostId: "host-a", workspace: wChildB1, parentAgent: aRootB, id: "ag-child-b1", workspaceId: "ws-child-b1", status: "idle", background: false, createdAt: "2026-01-03T00:00:00Z", title: "Child B1", requiresAttention: false },
      { ref: aChildB2, hostId: "host-a", workspace: wChildB2, parentAgent: aTabOfB, id: "ag-child-b2", workspaceId: "ws-child-b2", status: "idle", background: false, createdAt: "2026-01-04T00:00:00Z", title: "Child B2", requiresAttention: false },
    ],
    groups: [{ id: "g1", name: "Hub", projects: [p1.key, p2.key] }],
    activeAgent: aTabOfB,
    activeWorkspace: wHub,
  });
  const renderer = harness.mount();
  t.after(() => harness.unmount());

  const { familyColor } = harness.load("client/relationship-rail.tsx");
  const badge = renderer.root.findByProps({ accessibilityLabel: "2 个子 Agent", accessibilityRole: "text" });
  assert.equal(textOf(badge), "2 子", "badge counts only the representative primary family (aRootB), not all roots combined");
  assert.equal(
    badge.findByType("Icon").props.color,
    familyColor(aRootB.key),
    "badge adopts the active/highlighted primary root family's color",
  );

  // Hovering a child of the other root (aRootA) shifts the representative primary family and badge together.
  const childARow = renderer.root.findByProps({ accessibilityLabel: "打开Child A", accessibilityRole: "button" });
  act(() => childARow.props.onHoverIn());
  const hoveredBadge = renderer.root.findByProps({ accessibilityLabel: "1 个子 Agent", accessibilityRole: "text" });
  assert.equal(textOf(hoveredBadge), "1 子", "hovering another root's child updates the badge to that family's count");
  assert.equal(
    hoveredBadge.findByType("Icon").props.color,
    familyColor(aRootA.key),
    "badge color matches the hovered family",
  );
  act(() => childARow.props.onHoverOut());

  const railOverlay = renderer.root.findByProps({ accessibilityElementsHidden: true, pointerEvents: "none" });
  assert.equal(
    railOverlay.findAllByProps({ testID: "rail-parent-node" }).length,
    2,
    "both root families in the shared workspace render rails",
  );
  assert.equal(
    railOverlay.findAllByProps({ testID: "rail-child-node" }).length,
    3,
    "all 3 cross-workspace children across both families render child dots",
  );
});

test("relationshipRows handles a 6,000-node deep chain iteratively without stack overflow and caps guides at 3 levels", () => {
  const load = createLoader();
  const model = load("client/relationship-model.ts");

  const depthCount = 6000;
  const groups = [];
  let prev = null;
  for (let i = 0; i < depthCount; i++) {
    const agent = ref("agent", "h1", `n${i}`);
    groups.push({ key: `w:h1:ws-${i}`, items: [agent] });
    if (prev) groups.push({ key: `a:${prev.key}`, items: [agent] });
    prev = agent;
  }

  const rel = model.agentRelationships(groups);
  const rows = model.relationshipRows(rel);
  assert.equal(rows.length, depthCount);
  assert.equal(rows[0].depth, 0);
  assert.equal(rows[depthCount - 1].depth, depthCount - 1);
  assert.equal(rows[depthCount - 1].agent.id, `n${depthCount - 1}`);
  for (const row of rows) {
    assert.ok(row.guides.length <= 3, `guides length (${row.guides.length}) must stay capped at 3`);
  }

  // Verify branching deep tree keeps the first 3 non-last ancestor guide flags and caps at 3.
  const branchGroups = [];
  let parent = ref("agent", "h1", "b0");
  branchGroups.push({ key: "w:h1:b0", items: [parent] });
  for (let level = 1; level <= 6; level++) {
    const first = ref("agent", "h1", `b${level}`);
    const sibling = ref("agent", "h1", `b${level}-sib`);
    branchGroups.push({ key: `w:h1:b${level}`, items: [first] });
    branchGroups.push({ key: `w:h1:b${level}-sib`, items: [sibling] });
    branchGroups.push({ key: `a:${parent.key}`, items: [first, sibling] });
    parent = first;
  }
  const branchRows = plain(model.relationshipRows(model.agentRelationships(branchGroups)));
  const deepest = branchRows.find((r) => r.agent.id === "b6");
  assert.equal(deepest.depth, 6);
  assert.deepEqual(deepest.guides, [true, true, true], "deepest row keeps exactly 3 ancestor guide flags");
});

test("web sync batch reads container getBoundingClientRect once and deduplicates shared multi-root nodes", (t) => {
  const load = createLoader({
    "react-native": { Platform: { OS: "web" }, View: "View" },
  });
  const { useRelationshipRail, clearLaneCountCache } = load("client/relationship-rail.tsx");
  clearLaneCountCache();

  const families = [];
  const rowKeys = [];
  const sharedA = ref("agent", "h1", "shared-a");
  const sharedB = ref("agent", "h1", "shared-b");
  const sharedChildA = ref("agent", "h1", "shared-ca");
  const sharedChildB = ref("agent", "h1", "shared-cb");
  families.push({ parent: sharedA, children: [sharedChildA] });
  families.push({ parent: sharedB, children: [sharedChildB] });
  rowKeys.push(sharedChildA.key, sharedChildB.key);

  for (let i = 0; i < 10; i++) {
    const p = ref("agent", "h1", `p-${i}`);
    const c = ref("agent", "h1", `c-${i}`);
    families.push({ parent: p, children: [c] });
    rowKeys.push(p.key, c.key);
  }

  let containerRectReads = 0;
  let sharedNodeRectReads = 0;
  let hookApi;
  const scrollRef = { current: { scrollTo() {} } };

  const sharedNode = {
    getBoundingClientRect: () => {
      sharedNodeRectReads += 1;
      return { top: 120, width: 260, height: 28 };
    },
  };

  function SharedRow({ register }) {
    const refCb = React.useCallback(
      (node) => {
        register(sharedA.key, node);
        register(sharedB.key, node);
      },
      [register],
    );
    return React.createElement("View", { ref: refCb, testID: "shared-row" });
  }

  function SingleRow({ agentKey, register }) {
    const refCb = React.useCallback((node) => register(agentKey, node), [agentKey, register]);
    return React.createElement("View", { ref: refCb, testID: agentKey });
  }

  function Harness() {
    const contentRef = React.useRef(null);
    hookApi = useRelationshipRail(families, contentRef, scrollRef, { layoutKey: "batch", hasVisibleFamily: true });
    return React.createElement(
      "View",
      { ref: contentRef, testID: "container" },
      React.createElement(SharedRow, { register: hookApi.register }),
      rowKeys.map((key) => React.createElement(SingleRow, { key, agentKey: key, register: hookApi.register })),
    );
  }

  let topCursor = 160;
  const createNodeMock = (element) => {
    const id = element.props?.testID;
    if (id === "container") {
      return {
        getBoundingClientRect: () => {
          containerRectReads += 1;
          return { top: 100, width: 260, height: 1200 };
        },
      };
    }
    if (id === "shared-row") return sharedNode;
    const myTop = topCursor;
    topCursor += 32;
    return { getBoundingClientRect: () => ({ top: myTop, width: 260, height: 28 }) };
  };

  let renderer;
  act(() => {
    renderer = create(React.createElement(Harness), { createNodeMock });
  });
  t.after(() => act(() => renderer.unmount()));

  assert.equal(hookApi.rails.length, 12, "all 12 families measured in one sync pass");
  assert.equal(containerRectReads, 1, "container.getBoundingClientRect() must be read exactly once per sync batch");
  assert.equal(sharedNodeRectReads, 1, "shared multi-root DOM node must be measured once per sync batch");
});

test("web reordering workspaces inside the same project with unchanged total height synchronously updates rail coordinates", (t) => {
  const p1 = ref("project", "host-a", "proj-a");
  const w1 = ref("workspace", "host-a", "ws-1");
  const w2 = ref("workspace", "host-a", "ws-2");
  const a1 = ref("agent", "host-a", "ag-1");
  const a2 = ref("agent", "host-a", "ag-2");

  const projects = [{ ref: p1, hostId: "host-a", displayName: "proj-a", iconRevision: null }];
  let ws1Prompt = "2026-01-05T10:00:00Z";
  let ws2Prompt = "2026-01-01T10:00:00Z";
  const currentWorkspaces = () => [
    {
      ref: w1, hostId: "host-a", project: p1, pinnedAt: null, labels: [], background: false,
      branch: "main", createdAt: "2026-01-01T00:00:00Z", lastPromptAt: ws1Prompt, parentAgent: null,
      indicator: "done", indicatorLabel: null, id: "ws-1", projectId: "proj-a",
      projectDisplayName: "proj-a", name: "Alpha", title: "Alpha", status: "done",
      statusEnteredAt: null, archivingAt: null, diffStat: null,
    },
    {
      ref: w2, hostId: "host-a", project: p1, pinnedAt: null, labels: [], background: false,
      branch: "feat/child", createdAt: "2026-01-02T00:00:00Z", lastPromptAt: ws2Prompt, parentAgent: a1,
      indicator: "done", indicatorLabel: null, id: "ws-2", projectId: "proj-a",
      projectDisplayName: "proj-a", name: "Beta", title: "Beta", status: "done",
      statusEnteredAt: null, archivingAt: null, diffStat: null,
    },
  ];
  const agents = [
    { ref: a1, hostId: "host-a", workspace: w1, parentAgent: null, id: "ag-1", workspaceId: "ws-1", status: "idle", background: false, createdAt: "2026-01-01T00:00:00Z", title: "Alpha", requiresAttention: false },
    { ref: a2, hostId: "host-a", workspace: w2, parentAgent: a1, id: "ag-2", workspaceId: "ws-2", status: "idle", background: false, createdAt: "2026-01-02T00:00:00Z", title: "Beta", requiresAttention: false },
  ];

  // Dynamic Y rects that track current workspace order while container height stays constant (400px).
  const orderOf = () => (ws1Prompt >= ws2Prompt ? [w1.key, w2.key] : [w2.key, w1.key]);
  const topByAgent = (key) => {
    const order = orderOf();
    const idx = key === a1.key ? order.indexOf(w1.key) : order.indexOf(w2.key);
    return 140 + idx * 40;
  };

  // Stabilize unchanged query results across renders just like `@getpaseo/plugin`'s `createCollectionQuery`:
  // when `lastPromptAt` swaps two workspaces inside the same project, `useAgents`, `useProjects`, `useHosts`,
  // `useSettings`, and grouped `useWorkspaces` (which has no `orderBy`) keep identical array/object references,
  // while `ProjectBlock`'s ordered `useWorkspaces` returns the new `[w2, w1]` order.
  const stableHosts = [{ serverId: "host-a", label: "Mac", status: "online" }];
  const stableProjects = projects.map((p) => p.ref);
  const stableSettings = new Map();
  let cachedGroupedWorkspaces = null;
  let cachedGroupedWorkspacesSig = null;
  let cachedAgentGroups = null;
  let cachedAgentGroupsSig = null;

  let SidebarComponent = null;
  const load = createLoader({
    "react-native": { Platform: { OS: "web" } },
    "@getpaseo/plugin/client": {
      useTranslation: () => ({ locale: "en" }),
      useSettings: (doc) => {
        if (!stableSettings.has(doc.id)) {
          if (doc.id === "groups") {
            stableSettings.set(doc.id, {
              status: "ready", revision: "g1", values: { groups: [{ id: "g1", name: "G", projects: [p1.key] }], parents: {} },
              saving: false, saveError: null, save: async () => true, reset: async () => true, reload: async () => {},
            });
          } else if (doc.id === "layout") {
            stableSettings.set(doc.id, {
              status: "ready", revision: "l1", values: { collapsed: [] },
              saving: false, saveError: null, save: async () => true, reset: async () => true, reload: async () => {},
            });
          } else if (doc.id === "decorations") {
            stableSettings.set(doc.id, {
              status: "ready", revision: "d1", values: { groups: {}, projects: {}, workspaces: {} },
              saving: false, saveError: null, save: async () => true, reset: async () => true, reload: async () => {},
            });
          } else {
            stableSettings.set(doc.id, {
              status: "ready", revision: "a1", values: doc.schema.parse({ workspaceSort: "lastPrompt" }),
              saving: false, saveError: null, save: async () => true, reset: async () => true, reload: async () => {},
            });
          }
        }
        return stableSettings.get(doc.id);
      },
      useHosts: () => stableHosts,
      useProjects: () => stableProjects,
      useWorkspaces: (query = {}) => {
        const list = currentWorkspaces();
        let filtered = query.where ? list.filter(query.where) : [...list];
        if (typeof query.orderBy === "function") filtered.sort(query.orderBy);
        if (!query.groupBy) return filtered.map((w) => w.ref);
        const grouped = new Map();
        for (const item of filtered) {
          const key = query.groupBy(item);
          if (!grouped.has(key)) grouped.set(key, []);
          grouped.get(key).push(item.ref);
        }
        const entries = [...grouped.entries()].map(([key, items]) => ({ key, title: null, color: null, items }));
        const sig = entries.map((g) => `${g.key}:${g.items.map((r) => r.key).join(",")}`).join(";");
        if (sig === cachedGroupedWorkspacesSig && cachedGroupedWorkspaces) return cachedGroupedWorkspaces;
        cachedGroupedWorkspacesSig = sig;
        cachedGroupedWorkspaces = entries;
        return entries;
      },
      useAgents: (query = {}) => {
        const grouped = new Map();
        for (const item of agents) {
          if (query.where && !query.where(item)) continue;
          const raw = query.groupBy(item);
          const keys = Array.isArray(raw) ? raw : [raw];
          for (const key of keys) {
            if (!grouped.has(key)) grouped.set(key, []);
            grouped.get(key).push(item.ref);
          }
        }
        const entries = [...grouped.entries()].map(([key, items]) => ({ key, title: null, color: null, items }));
        const sig = entries.map((g) => `${g.key}:${g.items.map((r) => r.key).join(",")}`).join(";");
        if (sig === cachedAgentGroupsSig && cachedAgentGroups) return cachedAgentGroups;
        cachedAgentGroupsSig = sig;
        cachedAgentGroups = entries;
        return entries;
      },
      useProject: () => projects[0],
      useWorkspace: (wsRef, selector) => {
        const snap = currentWorkspaces().find((w) => w.ref.key === wsRef.key) ?? null;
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
  load("index.client.tsx").default({
    openSettings() {},
    addSettingsScreen() { return () => {}; },
    addSidebarView(contribution) { SidebarComponent = contribution.Component; return () => {}; },
  });

  const viewProps = {
    theme,
    layout: { compact: false, platform: "web" },
    active: { workspace: null, agent: null },
    navigation: { openWorkspace() {}, openAgent() {}, openTerminal() {}, openProject() {} },
    dismiss() {},
  };

  // Identify RelationAnchor Views via their child Pressable accessibilityLabel so rects follow swap!
  const createNodeMock = (element) => {
    if (element.type === "ScrollView") return { scrollTo() {} };
    if (element.type === "View") {
      if (element.props?.collapsable === false) {
        // Container View has children array including pinned/groups; RelationAnchor wraps WorkspaceRow.
        const childType = element.props?.children?.type;
        if (typeof childType === "function") {
          const refKey = element.props.children.props?.reference?.key;
          const agentKey = refKey === w1.key ? a1.key : a2.key;
          return {
            getBoundingClientRect: () => ({ top: topByAgent(agentKey), width: 260, height: 28 }),
          };
        }
        return {
          getBoundingClientRect: () => ({ top: 100, width: 260, height: 400 }),
        };
      }
      return { addEventListener() {}, removeEventListener() {}, querySelectorAll: () => [] };
    }
    return {};
  };

  let renderer;
  act(() => {
    renderer = create(React.createElement(SidebarComponent, viewProps), { createNodeMock });
  });
  t.after(() => act(() => renderer.unmount()));

  const parentDotTop = () => renderer.root.findByProps({ testID: "rail-parent-node" }).props.style.top;
  const childDotTop = () => renderer.root.findByProps({ testID: "rail-child-node" }).props.style.top;
  const initialParentTop = parentDotTop();
  const initialChildTop = childDotTop();
  assert.ok(initialParentTop < initialChildTop, "initially Alpha (parent) sits above Beta (child)");

  // Swap lastPromptAt so Beta moves above Alpha inside the SAME project (total height unchanged, no onLayout!).
  ws2Prompt = "2026-01-06T10:00:00Z";
  act(() => {
    renderer.update(React.createElement(SidebarComponent, { ...viewProps }));
  });

  // Immediately after synchronous update (no setTimeout/RAF), rail coordinates swap to match the new row positions.
  assert.ok(parentDotTop() > childDotTop(), "after same-project reorder, parent dot synchronously moves below child dot");
  assert.equal(Math.round(parentDotTop() - initialParentTop), 40, "parent rail dot shifted +40px synchronously");
  assert.equal(Math.round(childDotTop() - initialChildTop), -40, "child rail dot shifted -40px synchronously");
});

test("jumpToAgent skips unfolding collapsed group when target is pinned, and unfolds parent host Ungrouped for cross-host sub-projects", async (t) => {
  const data = sampleCrossProjectData();

  // 1) Pinned target in collapsed group/project: jumpToAgent must NOT unfold collapsed sections.
  const pinnedWorkspaces = data.workspaces.map((ws) =>
    ws.id === "ws-cli" ? { ...ws, pinnedAt: "2026-01-01T00:00:00Z" } : ws,
  );
  const pinnedHarness = makeHarness({
    projects: data.projects,
    workspaces: pinnedWorkspaces,
    agents: data.agents,
    groups: [
      { id: "parent-grp", name: "Parent Group", projects: [data.refs.pCli.key] },
      { id: "child-grp", name: "Child Group", projects: [data.refs.pRep.key, data.refs.pPerm.key] },
    ],
    collapsed: ["g:parent-grp", `p:${data.refs.pCli.key}`],
    appearance: { showPinned: true },
    activeAgent: data.refs.aRep,
    activeWorkspace: data.refs.wRep,
  });
  pinnedHarness.mount();
  t.after(() => pinnedHarness.unmount());

  await act(async () => {
    assert.equal(pinnedHarness.fireKeyOnAgent(data.refs.aRep.key, "p"), true);
    await new Promise((r) => setTimeout(r, 15));
  });
  assert.deepEqual(pinnedHarness.openedAgents, [data.refs.aCli]);
  assert.equal(pinnedHarness.savedLayouts.length, 0, "jumping to a pinned workspace must not unfold its collapsed group/project");

  // 2) Cross-host nested sub-project in Ungrouped: pSub (host-b) nested under pParent (host-a).
  // Real Paseo project ref keys are JSON tuples `["hostId","projectId"]` so `parseProjectKey` splits
  // Ungrouped by host (`ungrouped:host-a` vs `ungrouped:host-b`); jumpToAgent must unfold `ungrouped:host-a`.
  const projectRef = (hostId, id) => ({ kind: "project", hostId, id, key: JSON.stringify([hostId, id]) });
  const pHostA = projectRef("host-a", "proj-parent-a");
  const pSubHostB = projectRef("host-b", "proj-sub-b");
  const pTrigger = projectRef("host-a", "proj-trigger");
  const wTrigger = ref("workspace", "host-a", "ws-trigger");
  const wSub = ref("workspace", "host-b", "ws-sub");
  const aTrigger = ref("agent", "host-a", "ag-trigger");
  const aSub = ref("agent", "host-b", "ag-sub");

  const crossHostHarness = makeHarness({
    projects: [
      { ref: pHostA, hostId: "host-a", displayName: "Parent A", iconRevision: null },
      { ref: pSubHostB, hostId: "host-b", displayName: "Sub B", iconRevision: null },
      { ref: pTrigger, hostId: "host-a", displayName: "Trigger", iconRevision: null },
    ],
    workspaces: [
      {
        ref: wTrigger, hostId: "host-a", project: pTrigger, pinnedAt: null, labels: [], background: false,
        branch: "main", createdAt: "2026-01-01T00:00:00Z", lastPromptAt: null, parentAgent: null,
        indicator: "done", indicatorLabel: null, id: "ws-trigger", projectId: "proj-trigger",
        projectDisplayName: "Trigger", name: "Trigger WS", title: "Trigger WS", status: "done",
        statusEnteredAt: null, archivingAt: null, diffStat: null,
      },
      {
        ref: wSub, hostId: "host-b", project: pSubHostB, pinnedAt: null, labels: [], background: false,
        branch: "main", createdAt: "2026-01-02T00:00:00Z", lastPromptAt: null, parentAgent: aTrigger,
        indicator: "done", indicatorLabel: null, id: "ws-sub", projectId: "proj-sub-b",
        projectDisplayName: "Sub B", name: "Sub WS", title: "Sub WS", status: "done",
        statusEnteredAt: null, archivingAt: null, diffStat: null,
      },
    ],
    agents: [
      { ref: aTrigger, hostId: "host-a", workspace: wTrigger, parentAgent: null, id: "ag-trigger", workspaceId: "ws-trigger", status: "idle", background: false, createdAt: "2026-01-01T00:00:00Z", title: "Trigger WS", requiresAttention: false },
      { ref: aSub, hostId: "host-b", workspace: wSub, parentAgent: aTrigger, id: "ag-sub", workspaceId: "ws-sub", status: "idle", background: false, createdAt: "2026-01-02T00:00:00Z", title: "Sub WS", requiresAttention: false },
    ],
    groups: [{ id: "g1", name: "Open", projects: [pTrigger.key] }],
    parents: { [pSubHostB.key]: pHostA.key },
    collapsed: ["u:host-a", "u:host-b", `p:${pHostA.key}`, `p:${pSubHostB.key}`],
    activeAgent: aTrigger,
    activeWorkspace: wTrigger,
  });
  const crossHostRenderer = crossHostHarness.mount();
  t.after(() => crossHostHarness.unmount());

  await act(async () => {
    assert.equal(crossHostHarness.fireKeyOnAgent(aTrigger.key, "]"), true);
    await new Promise((r) => setTimeout(r, 15));
  });
  assert.deepEqual(crossHostHarness.openedAgents, [aSub]);
  assert.equal(crossHostHarness.savedLayouts.length, 1);
  assert.deepEqual(
    crossHostHarness.savedLayouts[0],
    ["u:host-b"],
    "jumpToAgent unfolds parent host's u:host-a section (leaving u:host-b folded) along with parent and sub-project",
  );
  assert.ok(
    crossHostRenderer.root.findByProps({ accessibilityLabel: "打开Sub WS", accessibilityRole: "button" }),
    "cross-host nested sub-project workspace is now mounted",
  );
});

test("the workspace settings preview folds its two example agents without saving changes", (t) => {
  const load = createLoader();
  const { AppearanceSettings } = load("client/settings-screen.tsx");
  let renderer;
  act(() => {
    renderer = create(React.createElement(AppearanceSettings, { theme, layout: { compact: true } }));
  });
  t.after(() => act(() => renderer.unmount()));
  const press = (label) => act(() => renderer.root.findByProps({ accessibilityLabel: label }).props.onPress());
  press("Workspaces");
  assert.ok(textOf(renderer.toJSON()).includes("Test sign-in"));
  assert.ok(textOf(renderer.toJSON()).includes("Review changes"));
  press("Hide subagents in Fix login screen (2)");
  assert.ok(!textOf(renderer.toJSON()).includes("Test sign-in"));
  press("Show subagents in Fix login screen (2)");
  assert.ok(textOf(renderer.toJSON()).includes("Review changes"));
  assert.equal(renderer.root.findAllByProps({ accessibilityLabel: "Open Review changes" }).length, 0);
});

test("a root with local tabs does not suppress another root's cross-workspace count", (t) => {
  const data = sampleCrossProjectData();
  const root = data.agents[0];
  const local = { ...root, ref: ref("agent", "host-a", "local"), id: "local", title: "Local root" };
  const tab = { ...root, ref: ref("agent", "host-a", "tab"), id: "tab", title: "Local tab", status: "running", parentAgent: local.ref };
  const harness = makeHarness({
    ...data, locale: "en", agents: [local, tab, ...data.agents], activeAgent: tab.ref, activeWorkspace: local.workspace,
  });
  const renderer = harness.mount();
  t.after(() => harness.unmount());
  assert.equal(renderer.root.findAllByProps({ accessibilityLabel: "2 child agents" }).length, 1);
  assert.equal(renderer.root.findAllByProps({ accessibilityLabel: "Open Local tab" }).length, 1);
});

test("local and relation branches stay visible on both themes and meet across row gaps", (t) => {
  for (const dark of [false, true]) {
    const colors = dark
      ? { ...theme.colors, foreground: "#fafafa", foregroundMuted: "#a2a4b0", border: "#22232e", surface0: "#131521" }
      : theme.colors;
    const { SubagentLine } = createLoader()("client/relationships.tsx");
    let renderer;
    act(() => {
      renderer = create(React.createElement(SubagentLine, {
        row: { depth: 2, guides: [true], last: true },
        indent: 10, theme: { colors }, title: "Worker", indicator: "running", tree: true, compact: true,
      }));
    });
    t.after(() => act(() => renderer.unmount()));
    const views = renderer.root.findAllByType("View").map((v) => flattenStyle(v.props.style));
    const elbow = views.find((style) => style.borderBottomLeftRadius > 0);
    assert.equal(elbow?.borderBottomWidth, 2);
    assert.equal(elbow.borderLeftWidth, 2);
    assert.ok(elbow.top <= -2, "cover the relation list's row gap");
    const ancestor = views.find((style) => style.position === "absolute" && style.width === 2);
    assert.equal(ancestor?.backgroundColor, elbow.borderColor);
    assert.notEqual(elbow.borderColor, colors.border);
    assert.ok(ancestor.top <= -2);
  }
});

test("workspace guides brighten on hover without changing the row indentation", (t) => {
  const { fixture } = tabFixture();
  const harness = makeHarness(fixture);
  const renderer = harness.mount();
  t.after(() => harness.unmount());
  const child = renderer.root.findByProps({ accessibilityLabel: "Open Design UI", accessibilityRole: "button" });
  const indent = flattenStyle(child.props.style).paddingLeft;
  const guide = () => child.findAllByType("View").map((view) => flattenStyle(view.props.style))
    .find((style) => style.position === "absolute" && style.width === 2);
  const idle = guide();
  assert.ok(idle && idle.backgroundColor !== theme.colors.border);
  assert.equal(idle.top, 0, "project rows already touch");
  act(() => child.props.onHoverIn());
  assert.notEqual(guide().backgroundColor, idle.backgroundColor);
  assert.equal(flattenStyle(child.props.style).paddingLeft, indent);
  act(() => child.props.onHoverOut());
  assert.equal(guide().backgroundColor, idle.backgroundColor);
});

function multiRootReturnFixture(extra = {}) {
  const pMain = ref("project", "host-a", "proj-main");
  const pRemote = ref("project", "host-b", "proj-remote");
  const wMain = ref("workspace", "host-a", "ws-main");
  const wRemote = ref("workspace", "host-b", "ws-remote");

  const rootA = ref("agent", "host-a", "ag-root-a");
  const rootB = ref("agent", "host-a", "ag-root-b");
  const sub1 = ref("agent", "host-a", "ag-sub-1");
  const sub2 = ref("agent", "host-a", "ag-sub-2");
  const remoteChild = ref("agent", "host-b", "ag-remote-child");

  const projects = [
    { ref: pMain, hostId: "host-a", displayName: "proj-main", iconRevision: null },
    { ref: pRemote, hostId: "host-b", displayName: "proj-remote", iconRevision: null },
  ];
  const workspaces = [
    {
      ref: wMain, hostId: "host-a", project: pMain, pinnedAt: extra.pinned ? "2026-01-05T00:00:00Z" : null,
      labels: [], background: false, branch: "main", createdAt: "2026-01-01T00:00:00Z", lastPromptAt: null,
      parentAgent: null, indicator: "running", indicatorLabel: "Running", id: "ws-main", projectId: "proj-main",
      projectDisplayName: "proj-main", name: "Main WS", title: "Main WS", status: "running",
      statusEnteredAt: null, archivingAt: null, diffStat: null,
    },
    {
      ref: wRemote, hostId: "host-b", project: pRemote, pinnedAt: null,
      labels: [], background: false, branch: "feat/remote", createdAt: "2026-01-02T00:00:00Z", lastPromptAt: null,
      parentAgent: rootA, indicator: "done", indicatorLabel: null, id: "ws-remote", projectId: "proj-remote",
      projectDisplayName: "proj-remote", name: "Remote WS", title: "Remote WS", status: "done",
      statusEnteredAt: null, archivingAt: null, diffStat: null,
    },
  ];
  const agents = [
    {
      ref: rootA, hostId: "host-a", workspace: wMain, parentAgent: null, id: "ag-root-a", workspaceId: "ws-main",
      status: "idle", background: false, createdAt: "2026-01-01T00:00:00Z", title: "Root A", requiresAttention: false,
    },
    {
      ref: rootB, hostId: "host-a", workspace: wMain, parentAgent: null, id: "ag-root-b", workspaceId: "ws-main",
      status: "idle", background: false, createdAt: "2026-01-02T00:00:00Z", title: "Root B", requiresAttention: false,
    },
    {
      ref: sub1, hostId: "host-a", workspace: wMain, parentAgent: rootB, id: "ag-sub-1", workspaceId: "ws-main",
      status: "running", background: false, createdAt: "2026-01-03T00:00:00Z", title: "Sub 1", requiresAttention: false,
    },
    {
      ref: sub2, hostId: "host-a", workspace: wMain, parentAgent: extra.nested ? sub1 : rootB, id: "ag-sub-2", workspaceId: "ws-main",
      status: "running", background: false, createdAt: "2026-01-04T00:00:00Z", title: "Sub 2", requiresAttention: false,
    },
    {
      ref: remoteChild, hostId: "host-b", workspace: wRemote, parentAgent: rootA, id: "ag-remote-child", workspaceId: "ws-remote",
      status: "idle", background: false, createdAt: "2026-01-05T00:00:00Z", title: "Remote Child", requiresAttention: false,
    },
  ];
  return {
    refs: { pMain, pRemote, wMain, wRemote, rootA, rootB, sub1, sub2, remoteChild },
    fixture: {
      locale: "en",
      projects,
      workspaces,
      agents,
      groups: [{ id: "g1", name: "Work", projects: [pMain.key, pRemote.key] }],
    },
  };
}

test("clicking a multi-root workspace row while focused on a local subagent opens that subagent's owning root in project and pinned sections", (t) => {
  for (const pinned of [false, true]) {
    const { refs, fixture } = multiRootReturnFixture({ pinned });
    const harness = makeHarness({
      ...fixture,
      appearance: { showPinned: true },
      activeWorkspace: refs.wMain,
      activeAgent: refs.sub1,
    });
    const renderer = harness.mount();
    t.after(() => harness.unmount());

    // Root A's cross-workspace rail badge stays intact while Root B owns Sub 1.
    assert.equal(renderer.root.findAllByProps({ accessibilityLabel: "1 child agent", accessibilityRole: "text" }).length, 1);

    const wsRow = renderer.root.findByProps({ accessibilityLabel: "Open Main WS, Running", accessibilityRole: "button" });
    act(() => wsRow.props.onPress());
    assert.deepEqual(harness.openedAgents, [refs.rootB], `pinned=${pinned}: clicking workspace row returns to Root B, not Root A`);
    assert.deepEqual(harness.openedWorkspaces, [], `pinned=${pinned}: must not fall back to openWorkspace`);
  }
});

test("clicking a collapsed workspace row while focused on a nested same-workspace subagent opens its owning root", (t) => {
  const { refs, fixture } = multiRootReturnFixture({ nested: true });
  const harness = makeHarness({
    ...fixture,
    collapsed: [`w:${refs.wMain.key}`],
    activeWorkspace: refs.wMain,
    activeAgent: refs.sub2,
  });
  const renderer = harness.mount();
  t.after(() => harness.unmount());

  assert.ok(!textOf(renderer.toJSON()).includes("Sub 2"), "nested subagent row is folded under the workspace");
  const wsRow = renderer.root.findByProps({ accessibilityLabel: "Open Main WS, Running", accessibilityRole: "button" });
  act(() => wsRow.props.onPress());
  assert.deepEqual(harness.openedAgents, [refs.rootB]);
  assert.deepEqual(harness.openedWorkspaces, []);
});

test("clicking a plain workspace row while focused on a finished/idle local subagent tab opens its owning root", (t) => {
  const p1 = ref("project", "host-a", "proj-solo");
  const w1 = ref("workspace", "host-a", "ws-solo");
  const rootB = ref("agent", "host-a", "ag-root-b");
  const doneSub = ref("agent", "host-a", "ag-done-sub");

  const harness = makeHarness({
    locale: "en",
    projects: [{ ref: p1, hostId: "host-a", displayName: "proj-solo", iconRevision: null }],
    workspaces: [
      {
        ref: w1, hostId: "host-a", project: p1, pinnedAt: null, labels: [], background: false,
        branch: "main", createdAt: "2026-01-01T00:00:00Z", lastPromptAt: null, parentAgent: null,
        indicator: "done", indicatorLabel: null, id: "ws-solo", projectId: "proj-solo",
        projectDisplayName: "proj-solo", name: "Solo WS", title: "Solo WS", status: "done",
        statusEnteredAt: null, archivingAt: null, diffStat: null,
      },
    ],
    agents: [
      {
        ref: rootB, hostId: "host-a", workspace: w1, parentAgent: null, id: "ag-root-b", workspaceId: "ws-solo",
        status: "idle", background: false, createdAt: "2026-01-01T00:00:00Z", title: "Root B", requiresAttention: false,
      },
      {
        ref: doneSub, hostId: "host-a", workspace: w1, parentAgent: rootB, id: "ag-done-sub", workspaceId: "ws-solo",
        status: "idle", background: false, createdAt: "2026-01-02T00:00:00Z", title: "Done Sub", requiresAttention: false,
      },
    ],
    groups: [{ id: "g1", name: "Work", projects: [p1.key] }],
    activeWorkspace: w1,
    activeAgent: doneSub,
  });
  const renderer = harness.mount();
  t.after(() => harness.unmount());

  // No running subagents and no cross-workspace rails -> plain WorkspaceRow branch (!related.length).
  assert.ok(!textOf(renderer.toJSON()).includes("Done Sub"));
  const wsRow = renderer.root.findByProps({ accessibilityLabel: "Open Solo WS", accessibilityRole: "button" });
  act(() => wsRow.props.onPress());
  assert.deepEqual(harness.openedAgents, [rootB]);
  assert.deepEqual(harness.openedWorkspaces, []);
});

test("multi-root root selection keeps openWorkspace and cross-workspace child click never jumps to parent workspace", (t) => {
  // 1) Already viewing root B in a multi-root workspace [A, B]: clicking W calls openWorkspace(W), not Root A.
  {
    const { refs, fixture } = multiRootReturnFixture();
    const harness = makeHarness({
      ...fixture,
      activeWorkspace: refs.wMain,
      activeAgent: refs.rootB,
    });
    const renderer = harness.mount();
    t.after(() => harness.unmount());

    const wsRow = renderer.root.findByProps({ accessibilityLabel: "Open Main WS, Running", accessibilityRole: "button" });
    act(() => wsRow.props.onPress());
    assert.deepEqual(harness.openedWorkspaces, [refs.wMain]);
    assert.deepEqual(harness.openedAgents, []);
  }

  // 2) Viewing a cross-workspace child C in W2 whose parent is A in W1: clicking W2 does not jump to A in W1.
  {
    const { refs, fixture } = multiRootReturnFixture();
    const harness = makeHarness({
      ...fixture,
      activeWorkspace: refs.wRemote,
      activeAgent: refs.remoteChild,
    });
    const renderer = harness.mount();
    t.after(() => harness.unmount());

    const remoteRow = renderer.root.findByProps({ accessibilityLabel: "Open Remote WS", accessibilityRole: "button" });
    act(() => remoteRow.props.onPress());
    assert.deepEqual(harness.openedAgents, [refs.remoteChild]);
    assert.equal(harness.openedAgents.some((agent) => agent.key === refs.rootA.key), false);
  }
});
