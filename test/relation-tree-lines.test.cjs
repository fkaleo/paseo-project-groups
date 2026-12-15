const assert = require("node:assert/strict");
const { test } = require("node:test");
const { act } = require("react-test-renderer");
const { flattenStyle, makeHarness, ref } = require("./helpers/loader.cjs");

// Each agent has its own workspace and project, so every By relation row carries a project line
// and stands taller than one line of text: the case from #77.
function treeFixture() {
  const entries = [
    { id: "lead", title: "Lead", parent: null, indicator: "done", status: "idle" },
    { id: "docs", title: "Docs", parent: "lead", indicator: "done", status: "idle" },
    { id: "check", title: "Check", parent: "docs", indicator: "done", status: "idle" },
    { id: "build", title: "Build", parent: "lead", indicator: "running", status: "running" },
  ];
  const agentRef = (id) => ref("agent", "host-a", `ag-${id}`);
  const projects = [];
  const workspaces = [];
  const agents = [];
  entries.forEach((entry, index) => {
    const project = ref("project", "host-a", `p-${entry.id}`);
    const workspace = ref("workspace", "host-a", `ws-${entry.id}`);
    const createdAt = `2026-01-0${index + 1}T00:00:00Z`;
    const parentAgent = entry.parent ? agentRef(entry.parent) : null;
    projects.push({ ref: project, hostId: "host-a", displayName: `p-${entry.id}`, iconRevision: null });
    workspaces.push({
      ref: workspace, hostId: "host-a", project, pinnedAt: null, labels: [], background: false,
      branch: "main", createdAt, lastPromptAt: null, parentAgent, indicator: entry.indicator,
      indicatorLabel: null, id: `ws-${entry.id}`, projectId: `p-${entry.id}`,
      projectDisplayName: `p-${entry.id}`, name: entry.title, title: entry.title, status: entry.indicator,
      statusEnteredAt: null, archivingAt: null, diffStat: null,
    });
    agents.push({
      ref: agentRef(entry.id), hostId: "host-a", workspace, parentAgent, id: `ag-${entry.id}`,
      workspaceId: `ws-${entry.id}`, status: entry.status, background: false, createdAt,
      title: entry.title, requiresAttention: false,
    });
  });
  return { locale: "en", projects, workspaces, agents };
}

function mountTree(t) {
  const harness = makeHarness(treeFixture());
  const renderer = harness.mount();
  t.after(() => harness.unmount());
  act(() => renderer.root.findByProps({ accessibilityLabel: "By relation" }).props.onPress());
  return renderer;
}

function hostParent(node) {
  let up = node.parent;
  while (typeof up.type !== "string") up = up.parent;
  return up;
}

/** A By relation row: its outer view (which holds the tree lines) and the measures lines use. */
function treeRow(renderer, title) {
  const press = renderer.root.find((node) =>
    node.type === "Pressable" && node.props.accessibilityLabel === `Open ${title}`);
  const row = press.parent;
  const pressStyle = flattenStyle(press.props.style);
  const name = press.find((node) => node.type === "Text" && node.props.children === title);
  const slot = press.find((node) => node.type === "View" && flattenStyle(node.props.style).flexShrink === 0 &&
    flattenStyle(node.props.style).height === 12);
  const indent = flattenStyle(row.props.style).paddingLeft;
  const slotWidth = flattenStyle(slot.props.style).width;
  // Tree lines are the row's absolutely placed views outside its button.
  const inButton = (node) => {
    for (let up = node; up && up !== row; up = up.parent) if (up === press) return true;
    return false;
  };
  const lines = row.findAll((node) => node.type === "View" && !inButton(node))
    .map((node) => flattenStyle(node.props.style))
    .filter((style) => style.position === "absolute");
  return {
    lines,
    titleCenter: pressStyle.paddingTop + flattenStyle(name.props.style).lineHeight / 2,
    rowHeight: pressStyle.minHeight,
    dotLine: flattenStyle(hostParent(slot).props.style).height,
    lineHeight: flattenStyle(name.props.style).lineHeight,
    dotCenter: indent + slotWidth / 2,
    slotEnd: indent + slotWidth,
    nameStart: indent + slotWidth + pressStyle.gap,
  };
}

/** Where a child row's corner turns and where its arm ends, for a last or a middle child. */
function corner(row) {
  const curve = row.lines.find((style) => style.borderBottomLeftRadius);
  if (curve) {
    const width = curve.borderLeftWidth;
    return { x: curve.left + width / 2, y: curve.top + curve.height - width / 2, end: curve.left + curve.width };
  }
  const arm = row.lines.find((style) => typeof style.height === "number" && style.top > 0);
  const width = arm.height;
  return { x: arm.left - width / 2, y: arm.top + width / 2, end: arm.left + arm.width };
}

/** The line a parent row draws from its title down to its children. */
function stem(row) {
  return row.lines.find((style) => style.top > 0 && style.bottom === 0);
}

test("By relation lines turn on each child's title line, not the middle of a tall row (#77)", (t) => {
  const renderer = mountTree(t);
  for (const title of ["Docs", "Check", "Build"]) {
    const row = treeRow(renderer, title);
    assert.ok(row.titleCenter < row.rowHeight / 2, `${title}: the project line makes the row taller than its title`);
    assert.equal(corner(row).y, row.titleCenter, `${title}: the corner meets the title line`);
    assert.equal(row.dotLine, row.lineHeight, `${title}: the status dot sits on the title line`);
  }
});

test("By relation parents draw their line from the title down to their first child (#77)", (t) => {
  const renderer = mountTree(t);
  const lead = treeRow(renderer, "Lead");
  const docs = treeRow(renderer, "Docs");
  const check = treeRow(renderer, "Check");
  const build = treeRow(renderer, "Build");
  const leadStem = stem(lead);
  assert.ok(leadStem, "a root with children draws a stem");
  assert.equal(leadStem.top, lead.titleCenter);
  assert.equal(leadStem.left + leadStem.width / 2, corner(build).x, "the stem lines up with its children's corners");
  assert.equal(stem(docs)?.top, docs.titleCenter, "a child with children of its own draws a stem too");
  assert.equal(stem(check), undefined, "a row without children draws no stem");
  assert.equal(stem(build), undefined);
});

test("By relation lines run through the parent's dot and reach the child's dot or name (#77)", (t) => {
  const renderer = mountTree(t);
  const lead = treeRow(renderer, "Lead");
  const docs = treeRow(renderer, "Docs");
  const check = treeRow(renderer, "Check");
  const build = treeRow(renderer, "Build");
  assert.equal(corner(docs).x, lead.dotCenter);
  assert.equal(corner(build).x, lead.dotCenter);
  assert.equal(corner(check).x, docs.dotCenter);
  // A finished row shows no dot, so the arm crosses the empty slot and stops just before the name.
  for (const row of [docs, check]) {
    assert.ok(corner(row).end > row.slotEnd && corner(row).end < row.nameStart);
  }
  // A running row's spinner is 12 points wide: the arm stops before it.
  assert.ok(corner(build).end < build.dotCenter - 6);
  assert.ok(corner(build).end > build.dotCenter - 12);
});
