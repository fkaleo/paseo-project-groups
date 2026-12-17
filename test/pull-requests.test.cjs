const assert = require("node:assert/strict");
const { test } = require("node:test");
const { createLoader, plain } = require("./helpers/loader.cjs");

function workspace(id, overrides = {}) {
  return {
    id,
    gitRuntime: { currentBranch: "topic" },
    githubRuntime: { pullRequest: {
      headRefName: "topic", state: "OPEN", number: 7, url: "https://github.com/org/repo/pull/7",
      title: "private title", ...overrides,
    } },
  };
}

test("one SDK list per host page, keeping only the host-resolved badge fields", async () => {
  const calls = [];
  const load = createLoader({
    "@getpaseo/plugin/client": {
      getPaseoClient: (host) => ({ workspaces: { list: async ({ page }) => {
        calls.push([host, page.cursor]);
        return page.cursor ? {
          entries: [workspace("closed", { state: "CLOSED" }), workspace("merged", { isMerged: true, state: "CLOSED" })],
          pageInfo: { hasMore: false },
        } : {
          entries: [workspace("open"), workspace("draft", { isDraft: true, number: undefined })],
          pageInfo: { hasMore: true, nextCursor: "next" },
        };
      } } }),
    },
  });
  const result = await load("client/pull-requests.ts").readPullRequests("host-b", false);
  assert.deepEqual(calls, [["host-b", undefined], ["host-b", "next"]]);
  for (const state of ["open", "draft", "merged", "closed"]) {
    assert.deepEqual(plain(result[JSON.stringify(["host-b", state, "topic"])]),
      { url: "https://github.com/org/repo/pull/7", number: 7, state: state === "draft" ? "open" : state });
  }
});

test("missing, stale, disabled or unsafe runtime data gives no link", async () => {
  const entries = [
    { id: "absent" }, { id: "none", githubRuntime: { pullRequest: null } },
    workspace("wrong-branch", { headRefName: "another" }), workspace("unknown", { state: "OTHER" }),
    workspace("wrong-number", { number: 4 }), workspace("spoof", { url: "https://github.com.evil/org/repo/pull/7" }),
    workspace("token", { url: "https://github.com/org/repo/pull/7?token=secret" }),
    ...[{ featuresEnabled: false }, { error: { message: "private" } }].map((fields, i) => {
      const row = workspace(String(i));
      Object.assign(row.githubRuntime, fields);
      return row;
    }),
  ];
  const load = createLoader({
    "@getpaseo/plugin/client": { getPaseoClient: () => ({
      workspaces: { list: async () => ({ entries, pageInfo: { hasMore: false } }) },
    }) },
  });
  assert.deepEqual(plain(await load("client/pull-requests.ts").readPullRequests("host-a", false)), {});
});

test("real query cache shares host reads and drops stale badges on failure", async (t) => {
  const React = require("react");
  const { act, create } = require("react-test-renderer");
  const query = require("@tanstack/react-query");
  const cache = new query.QueryClient();
  const calls = [];
  let offline = false;
  const load = createLoader({
    "@tanstack/react-query": query,
    "@getpaseo/plugin/client": { getPaseoClient: (host) => ({
      workspaces: { list: async () => {
        calls.push(host);
        if (offline && host === "a") throw new Error("offline");
        return { entries: [workspace("same")], pageInfo: { hasMore: false } };
      } },
    }) },
  });
  const { usePullRequests } = load("client/pull-requests.ts");
  function Probe() {
    const badges = usePullRequests(["a", "b"], false);
    return React.createElement("Result", { badges });
  }
  let renderer;
  await act(async () => {
    renderer = create(React.createElement(query.QueryClientProvider, { client: cache },
      React.createElement(Probe), React.createElement(Probe)));
  });
  t.after(() => {
    act(() => renderer.unmount());
    cache.clear();
  });
  const keys = () => Object.keys(renderer.root.findAllByType("Result")[0].props.badges);
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
  assert.deepEqual(calls, ["a", "b"]);
  assert.equal(keys().length, 2);
  offline = true;
  await act(async () => {
    await cache.invalidateQueries({ queryKey: ["project-groups", "pull-requests", "a"] });
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  assert.deepEqual(keys(), [JSON.stringify(["b", "same", "topic"])]);
  assert.deepEqual(calls, ["a", "b", "a"]);
});
