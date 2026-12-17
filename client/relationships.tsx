import { usePullRequest } from "./pull-requests";
import {
  useAgent,
  useAgents,
  useWorkspace,
  useWorkspaces,
  type AgentRef,
  type PluginSidebarViewProps,
  type WorkspaceRef,
} from "@getpaseo/plugin/client";
import type { WorkspaceIndicator } from "@getpaseo/plugin";
import { Icon } from "@getpaseo/plugin/client/ui";
import type { PluginAgentSnapshot } from "@getpaseo/plugin";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Pressable, Text, View } from "react-native";
import { useDecorations } from "./decor";
import { useT } from "./i18n";
import { useLook, useViewActions, type Look } from "./look";
import { compareWorkspaceTimes } from "./model";
import { activeFamily, relationshipRows, type AgentRelationships, type RelationshipRow, type RelationshipFamily } from "./relationship-model";
import { RelationshipRail, familyColor, withAlpha, type RailSegment } from "./relationship-rail";
import { agentIndicator } from "./model";
import {
  ActionButton,
  MetaLine,
  RowActions,
  StatusDot,
  TimeAgo,
  WorkspaceRow,
  canHover,
  indicatorColor,
  isBusyIndicator,
  statusSlotWidth,
  useRowStyles,
  type WorkspaceTabs,
} from "./rows";
import { sidebarNavProps } from "./web";

/** Narrow external store isolating hover highlight updates from the rest of the sidebar tree. */
export interface RelationshipHoverStore {
  getSnapshot(): string | null;
  hover(key: string): void;
  unhover(key: string): void;
  clear(): void;
  subscribe(listener: () => void): () => void;
}

export function createRelationshipHoverStore(): RelationshipHoverStore {
  let current: string | null = null;
  const listeners = new Set<() => void>();
  const emit = (next: string | null) => {
    if (next === current) return;
    current = next;
    for (const listener of listeners) listener();
  };
  return {
    getSnapshot: () => current,
    hover: (key: string) => emit(key),
    // Guard against adjacent-row ordering where B.onHoverIn fires before A.onHoverOut.
    unhover: (key: string) => {
      if (current === key) emit(null);
    },
    clear: () => emit(null),
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

function isKeyInFamily(family: RelationshipFamily | null, key: string): boolean {
  if (!family) return false;
  if (family.parent.key === key) return true;
  return family.children.some((child) => child.key === key);
}

function useIsAgentHighlighted(
  model: AgentRelationships,
  activeAgentKey: string | null,
  hoverStore: RelationshipHoverStore,
  key: string,
): boolean {
  const getSnapshot = useCallback(() => {
    const hovered = hoverStore.getSnapshot();
    const family = activeFamily(model, hovered) ?? activeFamily(model, activeAgentKey);
    return isKeyInFamily(family, key);
  }, [activeAgentKey, hoverStore, key, model]);
  return useSyncExternalStore(hoverStore.subscribe, getSnapshot, getSnapshot);
}

function useHighlightedRelatedKey(
  model: AgentRelationships,
  activeAgentKey: string | null,
  hoverStore: RelationshipHoverStore,
  related: readonly AgentRef[],
  activeRootKey: string | undefined,
): string | null {
  const getSnapshot = useCallback(() => {
    const hovered = hoverStore.getSnapshot();
    const family = activeFamily(model, hovered) ?? activeFamily(model, activeAgentKey);
    if (!family) return null;
    if (
      activeRootKey !== undefined &&
      related.some((item) => item.key === activeRootKey) &&
      isKeyInFamily(family, activeRootKey)
    ) {
      return activeRootKey;
    }
    const matched = related.find((item) => isKeyInFamily(family, item.key));
    return matched ? matched.key : null;
  }, [activeAgentKey, activeRootKey, hoverStore, model, related]);
  return useSyncExternalStore(hoverStore.subscribe, getSnapshot, getSnapshot);
}

/** Subscribes solely to hover changes to drive RelationshipRail highlight without re-rendering GroupsList. */
export function LiveRelationshipRail({
  rails,
  laneCount,
  model,
  activeAgentKey,
  hoverStore,
  theme,
}: {
  rails: readonly RailSegment[];
  laneCount: number;
  model: AgentRelationships;
  activeAgentKey: string | null;
  hoverStore: RelationshipHoverStore;
  theme: PluginSidebarViewProps["theme"];
}) {
  const hoveredKey = useSyncExternalStore(hoverStore.subscribe, hoverStore.getSnapshot, hoverStore.getSnapshot);
  const family = useMemo(
    () => activeFamily(model, hoveredKey) ?? activeFamily(model, activeAgentKey),
    [activeAgentKey, hoveredKey, model],
  );
  return (
    <RelationshipRail
      rails={rails}
      laneCount={laneCount}
      activeParentKey={family?.parent.key ?? null}
      theme={theme}
    />
  );
}

export interface RelationshipActions {
  view: PluginSidebarViewProps;
  model: AgentRelationships;
  activeAgentKey: string | null;
  hoverStore: RelationshipHoverStore;
  open(agent: AgentRef): void;
  /** `running` asks before archiving, because archiving stops the run. */
  archive(agent: AgentRef, options: { name: string; running: boolean }): void;
  register(key: string, node: View | null): void;
  refresh(): void;
  refreshSync(): void;
}

function isAgentSelected(sidebar: RelationshipActions, agent: AgentRef, singleWorkspace?: WorkspaceRef): boolean {
  const activeAgent = sidebar.view.active.agent;
  if (activeAgent) {
    const resolved = sidebar.model.rootOf.get(activeAgent.key);
    if (resolved && sidebar.model.agents.has(resolved.key)) {
      return resolved.key === agent.key;
    }
  }
  return !!singleWorkspace && sidebar.view.active.workspace?.key === singleWorkspace.key;
}

/** Quiet, non-expanding badge on parent rows echoing the family rail color. */
function ChildBadge({
  count,
  familyHex,
  highlighted,
  theme,
}: {
  count: number;
  familyHex: string;
  highlighted: boolean;
  theme: PluginSidebarViewProps["theme"];
}) {
  const t = useT();
  const look = useLook();
  const styles = useRowStyles(theme);
  const iconColor = highlighted ? familyHex : withAlpha(familyHex, 0.85);
  return (
    <View
      pointerEvents="none"
      accessible
      accessibilityRole="text"
      accessibilityLabel={t("relation.children", { count })}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        flexShrink: 0,
        paddingHorizontal: 5,
        paddingVertical: 1,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: highlighted ? withAlpha(familyHex, 0.55) : withAlpha(familyHex, 0.3),
        backgroundColor: highlighted ? withAlpha(familyHex, 0.12) : undefined,
      }}
    >
      <Icon name="GitFork" size={Math.max(9, look.small - 1)} color={iconColor} />
      <Text selectable={false} numberOfLines={1} style={[styles.detail, highlighted ? { color: familyHex } : null]}>
        {t("relation.count", { count })}
      </Text>
    </View>
  );
}

function RelationAnchor({
  agentKeys,
  rowIndex,
  sidebar,
  children,
}: {
  agentKeys: readonly string[];
  rowIndex?: number;
  sidebar: RelationshipActions;
  children: ReactNode;
}) {
  const { register, refresh, refreshSync } = sidebar;
  const nodeRef = useRef<View | null>(null);
  const latestKeysRef = useRef<readonly string[]>(agentKeys);
  latestKeysRef.current = agentKeys;
  const activeKeysRef = useRef<readonly string[]>(agentKeys);
  const keysSig = agentKeys.join("\0");

  const ref = useCallback(
    (node: View | null) => {
      nodeRef.current = node;
      for (const key of activeKeysRef.current) register(key, node);
    },
    [register],
  );

  // Keep multi-root registrations in sync when a workspace's related root set changes.
  useLayoutEffect(() => {
    const prev = activeKeysRef.current;
    const next = latestKeysRef.current;
    const nextSet = new Set(next);
    for (const key of prev) {
      if (!nextSet.has(key)) register(key, null);
    }
    activeKeysRef.current = next;
    const node = nodeRef.current;
    if (node) {
      for (const key of next) register(key, node);
    }
  }, [keysSig, register]);

  // Reordering workspaces inside a project preserves container height (so ResizeObserver does not
  // fire); trigger a synchronous re-measure when this row's index changes.
  const prevRowIndexRef = useRef<number | undefined>(rowIndex);
  useLayoutEffect(() => {
    if (prevRowIndexRef.current === rowIndex) return;
    prevRowIndexRef.current = rowIndex;
    refreshSync();
  }, [rowIndex, refreshSync]);

  return (
    <View
      ref={ref}
      collapsable={false}
      onLayout={(event) => {
        const rect = event?.nativeEvent?.layout;
        if (rect && (rect.width <= 0 || rect.height <= 0)) return;
        refresh();
      }}
    >
      {children}
    </View>
  );
}

/** Small host badge beside a project name in multi-host mode, matching By project's HostTag. */
function RelationHostTag({ label, theme }: { label: string; theme: PluginSidebarViewProps["theme"] }) {
  const look = useLook();
  return (
    <Text
      selectable={false}
      numberOfLines={1}
      style={{
        flexShrink: 0,
        maxWidth: 96,
        color: theme.colors.foregroundMuted,
        fontSize: Math.max(9, look.small - 1),
        lineHeight: look.smallLine,
        paddingHorizontal: 5,
        borderRadius: 4,
        borderWidth: 1,
        borderColor: theme.colors.border,
      }}
    >
      {label}
    </Text>
  );
}

const RELATION_ROW_GAP = 2;

/**
 * Where tree lines meet a row. `anchor` is the center of the title line, measured from the row's
 * top, so the corner stays on the title when a row wraps or carries a project line. `dotCenter`
 * is the dot's center from a row's indent: lines run through the dots. `armEnd` is where the
 * corner's arm stops, at the row's dot or, when the row shows none, just before its name.
 */
interface TreeAnchor {
  anchor: number;
  /** By relation only. Subagent lines in By project keep their offset under the workspace's dot. */
  dotCenter?: number;
  armEnd?: number;
}

/**
 * The anchor for a tree row whose title line starts `padTop` below its top. A row without a
 * visible dot (a finished one, or dots turned off) gets the arm up to its name instead.
 */
function treeAnchor(look: Look, { indent, padTop, gap, indicator }: {
  indent: number;
  padTop: number;
  gap: number;
  indicator: WorkspaceIndicator;
}): TreeAnchor {
  const slot = look.showStatusDots ? statusSlotWidth(look.runningIndicator) : 0;
  const dotCenter = look.showStatusDots ? slot / 2 : 3;
  const dotShown = look.showStatusDots && indicator !== "done";
  // A running mark fills the slot, a plain dot is 6 points wide. Leave a point of air before either.
  const radius = indicator === "running" ? slot / 2 : 3;
  const armEnd = dotShown ? indent + dotCenter - radius - 1 : indent + (slot ? slot + gap : 0) - 3;
  return { anchor: padTop + look.line / 2, dotCenter, armEnd };
}

function TreeGuides({
  depth,
  last,
  guides,
  step,
  baseIndent,
  theme,
  emphasized,
  rowGap = 0,
  at,
  stem = false,
}: {
  depth: number;
  last: boolean;
  guides: readonly boolean[];
  step: number;
  baseIndent: number;
  theme: PluginSidebarViewProps["theme"];
  emphasized: boolean;
  rowGap?: number;
  at: TreeAnchor;
  /** The row has children right below it: draw its line from the title down to the row's end. */
  stem?: boolean;
}) {
  const { relationWidth: width, relationColor } = useLook();
  if (depth <= 0 && !stem) return null;
  // Sidebar borders can be nearly identical to the background. Use the text
  // palette on both themes, including over the selected row's border-color fill.
  const color = relationColor ?? (emphasized ? theme.colors.foreground : withAlpha(theme.colors.foregroundMuted, 0.82));
  const offset = at.dotCenter !== undefined ? at.dotCenter - width / 2 : 3;
  const x = (level: number) => baseIndent + level * step + offset;
  const elbowX = x(Math.min(4, depth) - 1);
  const arm = Math.max(6, at.armEnd !== undefined ? at.armEnd - elbowX : step - 5);
  const top = rowGap ? -rowGap : 0;
  const vertical = (level: number) => (
    <View
      key={level}
      pointerEvents="none"
      style={{ position: "absolute", left: x(level), top, bottom: 0, width, backgroundColor: color }}
    />
  );
  return (
    <>
      {depth > 0 ? guides.slice(0, 3).map((active, level) => active ? vertical(level) : null) : null}
      {depth <= 0 ? null : last ? (
        <View
          pointerEvents="none"
          style={{
            position: "absolute", left: elbowX, top,
            height: at.anchor - top + width / 2, width: arm,
            borderLeftWidth: width, borderBottomWidth: width,
            borderBottomLeftRadius: 5, borderColor: color,
          }}
        />
      ) : (
        <>
          {vertical(Math.min(4, depth) - 1)}
          <View
            pointerEvents="none"
            style={{
              position: "absolute", left: elbowX + width, top: at.anchor - width / 2,
              width: arm - width, height: width,
              backgroundColor: color,
            }}
          />
        </>
      )}
      {stem ? (
        // Children hang from the level after this row's; a depth-4 row's children stay at level 3.
        <View
          pointerEvents="none"
          style={{
            position: "absolute", left: x(Math.min(3, depth)), top: at.anchor, bottom: 0,
            width, backgroundColor: color,
          }}
        />
      ) : null}
    </>
  );
}

/** Never infer a worker's settings from its parent. Keep provider subtitles intact. */
function modelLabel(item: {
  model?: string | null;
  thinkingOptionId?: string | null;
  subtitle?: string | null;
}): string | undefined {
  const model = item.model?.trim().replace(/^gpt-(\d+(?:\.\d+)*)(?:-([a-z]+))?$/i,
    (_, version: string, variant?: string) =>
      `GPT-${version}${variant ? " " + variant[0]!.toUpperCase() + variant.slice(1) : ""}`);
  const id = item.thinkingOptionId?.trim();
  const effort = id === "xhigh" ? "Extra High" : id && id[0]!.toUpperCase() + id.slice(1);
  return [model, effort].filter(Boolean).join(" · ") || item.subtitle?.trim() || undefined;
}

function AgentName({ title, detail, theme, selected, hovered, color, small = false }: {
  title: string;
  detail?: string;
  theme: PluginSidebarViewProps["theme"];
  selected: boolean;
  hovered: boolean;
  color?: string | null;
  small?: boolean;
}) {
  const look = useLook();
  const styles = useRowStyles(theme);
  const { flex, ...nameStyle } = styles.workspaceName;
  const name = (
    <Text
      selectable={false}
      numberOfLines={1}
      style={[
        nameStyle,
        detail ? { maxWidth: "100%" } : { flex },
        small && { fontSize: look.small },
        color ? { color } : null,
        selected ? { opacity: 1, fontWeight: "600" } : hovered ? { opacity: 1 } : null,
      ]}
    >
      {title}
    </Text>
  );
  if (!detail) return name;
  return (
    <View style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 7 }}>
      {name}
      <Text
        selectable={false}
        numberOfLines={1}
        style={[styles.detail, { fontSize: Math.max(10, look.small - 2), maxWidth: "100%" }]}
      >
        {detail}
      </Text>
    </View>
  );
}

function AgentRowContent({
  agent,
  workspaceRef,
  title: agentTitle,
  detail,
  indicator: agentStatus,
  indent,
  sidebar,
  last,
  branchDepth,
  guides,
  treeStep,
  treeBase,
  stem,
  hostLabel,
}: {
  agent: AgentRef;
  workspaceRef: WorkspaceRef;
  title: string | null;
  detail?: string;
  indicator: WorkspaceIndicator;
  indent: number;
  sidebar: RelationshipActions;
  last: boolean;
  branchDepth: number;
  guides: readonly boolean[];
  treeStep: number;
  treeBase: number;
  stem: boolean;
  hostLabel?: string | null;
}) {
  const look = useLook();
  const workspace = useWorkspace(workspaceRef, (item) => ({
    title: (look.workspaceTitle === "branch" ? item.branch : null) ?? item.title ?? item.name,
    branch: item.branch,
    project: item.projectDisplayName,
    labels: item.labels,
    additions: item.diffStat?.additions ?? 0,
    deletions: item.diffStat?.deletions ?? 0,
    indicator: item.indicator,
    indicatorLabel: item.indicatorLabel,
    enteredAt: item.statusEnteredAt,
  }));
  const [hovered, setHovered] = useState(false);
  const { view, model } = sidebar;
  const theme = view.theme;
  const t = useT();
  const styles = useRowStyles(theme);
  const workspaceColor = useDecorations().get("workspaces", workspaceRef.key).color;

  const singleRoot = (model.byWorkspace.get(workspaceRef.key)?.length ?? 0) === 1;
  // Single-agent workspaces follow the Branch title setting and custom workspace color like By project.
  const title =
    (look.workspaceTitle === "branch" && singleRoot && workspace?.branch ? workspace.branch : null) ??
    agentTitle ??
    workspace?.title ??
    agent.id;
  const nameColor = singleRoot ? workspaceColor : undefined;
  const active = isAgentSelected(sidebar, agent, singleRoot ? workspaceRef : undefined);
  // A workspace's only agent shows the workspace status, as By project does, which also counts
  // subagents working in that workspace's tabs.
  const status = singleRoot && workspace ? workspace.indicator : agentStatus;
  const statusLabel = singleRoot ? workspace?.indicatorLabel : null;
  const running = status === "running";
  const indicator = indicatorColor(status, theme);
  // The meta line under the name, by By project's rules: the branch unless the title already is
  // the branch, then the labels.
  const branch = look.showBranch && workspace?.branch && workspace.branch !== title ? workspace.branch : null;
  const labels = look.showLabels && workspace ? workspace.labels : [];
  const pr = usePullRequest(workspaceRef, workspace?.branch);
  const meta = pr || branch !== null || labels.length > 0;
  const showDiff = look.trailing === "diff" && ((workspace?.additions ?? 0) > 0 || (workspace?.deletions ?? 0) > 0);
  const showTimestamp = look.trailing === "timestamp" && !!workspace?.enteredAt;
  const highlighted = useIsAgentHighlighted(model, sidebar.activeAgentKey, sidebar.hoverStore, agent.key);
  useEffect(() => () => sidebar.hoverStore.unhover(agent.key), [agent.key, sidebar.hoverStore]);
  const agentKeys = useMemo(() => [agent.key], [agent.key]);
  const openLabel = statusLabel
    ? t("workspace.openWithStatus", { name: title, status: statusLabel })
    : t("workspace.open", { name: title });
  // The title line keeps its place when the name wraps or a project line follows, so the dot and
  // the tree lines stay on it.
  const padTop = workspace?.project || meta ? 3 : (look.row - look.line) / 2;
  const at = treeAnchor(look, { indent, padTop, gap: 5, indicator: status });

  return (
    <RelationAnchor agentKeys={agentKeys} sidebar={sidebar}>
      <View
        style={[
          styles.rounded,
          active
            ? styles.selected
            : highlighted
              ? { backgroundColor: theme.colors.surface1 }
              : null,
          {
            flexDirection: "row",
            alignItems: "center",
            paddingLeft: indent,
            paddingRight: 8,
            gap: 5,
          },
        ]}
      >
        <TreeGuides
          depth={branchDepth}
          last={last}
          guides={guides}
          step={treeStep}
          baseIndent={treeBase}
          theme={theme}
          emphasized={active || hovered || highlighted}
          rowGap={RELATION_ROW_GAP}
          at={at}
          stem={stem}
        />
        <Pressable
          {...sidebarNavProps({ pgNav: "", pgAgent: agent.key })}
          accessibilityRole="button"
          accessibilityState={{ selected: active }}
          accessibilityLabel={openLabel}
          accessibilityHint={detail}
          onPress={() => sidebar.open(agent)}
          onHoverIn={() => {
            setHovered(true);
            sidebar.hoverStore.hover(agent.key);
          }}
          onHoverOut={() => {
            setHovered(false);
            sidebar.hoverStore.unhover(agent.key);
          }}
          style={{
            flex: 1,
            flexDirection: "row",
            minWidth: 0,
            alignItems: "flex-start",
            minHeight: look.row,
            paddingTop: padTop,
            paddingBottom: padTop,
            gap: 5,
          }}
        >
          {look.showStatusDots ? (
            <View style={{ height: look.line, justifyContent: "center" }}>
              <StatusDot inTree theme={theme} color={indicator} running={running} />
            </View>
          ) : null}
          <View style={{ flex: 1, minWidth: 0, gap: workspace?.project || meta ? 1 : 0 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, minWidth: 0 }}>
              <AgentName title={title} detail={detail} theme={theme} selected={active} hovered={hovered} color={nameColor} />
              {showDiff && workspace ? (
                <Text selectable={false} numberOfLines={1} style={[styles.detail, { flexShrink: 0 }]}>
                  <Text style={{ color: theme.colors.statusSuccess }}>+{workspace.additions}</Text>{" "}
                  <Text style={{ color: theme.colors.statusDanger }}>−{workspace.deletions}</Text>
                </Text>
              ) : showTimestamp && workspace?.enteredAt ? (
                <TimeAgo iso={workspace.enteredAt} style={[styles.detail, { flexShrink: 0 }]} />
              ) : null}
            </View>
            {workspace?.project ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4, minWidth: 0 }}>
                <Icon name="Folder" size={Math.max(9, look.small - 1)} color={theme.colors.foregroundMuted} />
                <Text selectable={false} numberOfLines={2} style={[styles.detail, { flexShrink: 1, minWidth: 0 }]}>
                  {workspace.project}
                </Text>
                {hostLabel ? <RelationHostTag label={hostLabel} theme={theme} /> : null}
              </View>
            ) : null}
            {meta ? <MetaLine pr={pr} hostId={workspaceRef.hostId} branch={branch} labels={labels} theme={theme} /> : null}
          </View>
          {canHover(view.layout) ? (
            // Centered on the title line, like the dot, so it stays beside the name on tall rows.
            <View style={{ height: look.line, justifyContent: "center" }}>
              <RowActions show={hovered} detail={null} slots={1} iconSize={look.icon}>
                <ActionButton
                  icon="Archive"
                  label={t("relation.archive", { name: title })}
                  color={theme.colors.foregroundMuted}
                  size={look.icon}
                  onPress={() => sidebar.archive(agent, { name: title, running: isBusyIndicator(agentStatus) })}
                  onHoverIn={() => {
                    setHovered(true);
                    sidebar.hoverStore.hover(agent.key);
                  }}
                />
              </RowActions>
            </View>
          ) : null}
        </Pressable>
      </View>
    </RelationAnchor>
  );
}

function AgentRow({
  agent,
  indent,
  sidebar,
  last,
  branchDepth,
  guides,
  treeStep,
  treeBase,
  stem,
  hostLabel,
}: {
  agent: AgentRef;
  indent: number;
  sidebar: RelationshipActions;
  last: boolean;
  branchDepth: number;
  guides: readonly boolean[];
  treeStep: number;
  treeBase: number;
  stem: boolean;
  hostLabel?: (hostId: string) => string;
}) {
  const info = useAgent(agent, (item) => ({
    title: item.title,
    detail: item.parentAgent ? modelLabel(item) : undefined,
    workspace: item.workspace,
    indicator: agentIndicator(item),
  }));
  if (!info) return null;
  return (
    <AgentRowContent
      agent={agent}
      workspaceRef={info.workspace}
      title={info.title}
      detail={info.detail}
      indicator={info.indicator}
      indent={indent}
      sidebar={sidebar}
      last={last}
      branchDepth={branchDepth}
      guides={guides}
      treeStep={treeStep}
      treeBase={treeBase}
      stem={stem}
      hostLabel={hostLabel ? hostLabel(info.workspace.hostId) : null}
    />
  );
}

/** Provider sessions have rows but no independently navigable Paseo tab. */
function ProviderRow({ row, indent, sidebar, tree = false, stem = false }: {
  row: RelationshipRow;
  indent: number;
  sidebar: RelationshipActions;
  tree?: boolean;
  stem?: boolean;
}) {
  const { agent } = row;
  const { theme, layout } = sidebar.view;
  const t = useT();
  const { openSubagent } = useViewActions();
  const item = sidebar.model.providers.get(agent.key)!;
  const title = item.title?.trim() || t("relation.subagent");
  return (
    <RelationAnchor agentKeys={[agent.key]} sidebar={sidebar}>
      <SubagentLine
        row={row}
        indent={indent}
        compact={layout.compact}
        theme={theme}
        title={title}
        detail={modelLabel(item)}
        tree={tree}
        stem={stem}
        indicator="running"
        action={{ key: agent.key, open: () => sidebar.open(agent), parent: !openSubagent }}
      />
    </RelationAnchor>
  );
}

/** Local agent tabs have their own status. Project metadata belongs to the workspace above. */
function WorkspaceTabRow({ row, indent, sidebar }: {
  row: RelationshipRow;
  indent: number;
  sidebar: RelationshipActions;
}) {
  const { agent } = row;
  const { theme, active, layout } = sidebar.view;
  const t = useT();
  const item = useAgent(agent, (snapshot) => ({
    title: snapshot.title,
    detail: modelLabel(snapshot),
    indicator: agentIndicator(snapshot),
  }));
  if (!item) return null;
  return (
    <RelationAnchor agentKeys={[agent.key]} sidebar={sidebar}>
      <SubagentLine
        row={row}
        indent={indent}
        compact={layout.compact}
        theme={theme}
        title={item.title?.trim() || t("relation.subagent")}
        indicator={item.indicator}
        detail={item.detail}
        selected={active.agent?.key === agent.key}
        action={{ key: agent.key, open: () => sidebar.open(agent) }}
      />
    </RelationAnchor>
  );
}

/** The settings preview uses the same layout without registering real agent actions. */
export function SubagentLine({
  row, indent, compact, theme, title, detail, indicator, selected = false, action, tree = false, stem = false,
}: {
  row: Omit<RelationshipRow, "agent">;
  indent: number;
  compact: boolean;
  theme: PluginSidebarViewProps["theme"];
  title: string;
  detail?: string;
  indicator: WorkspaceIndicator;
  selected?: boolean;
  /** By relation: lines run through the dots, as on agent rows. */
  tree?: boolean;
  /** The row has children right below it. */
  stem?: boolean;
  action?: { key: string; open(): void; parent?: boolean };
}) {
  const { depth, last, guides } = row;
  const look = useLook();
  const styles = useRowStyles(theme);
  const t = useT();
  const [hovered, setHovered] = useState(false);
  const step = compact ? 12 : tree ? 14 : 15;
  const base = indent + (!tree && look.showStatusDots ? 6 : 0);
  const left = base + Math.min(depth, 4) * step;
  // Keep the title line where a one-line row has it; a wrapped model name grows the row downward.
  const padTop = (look.row - look.line) / 2;
  const anchor = treeAnchor(look, { indent: left, padTop, gap: styles.row.gap, indicator });
  const at = tree ? anchor : { anchor: anchor.anchor };
  const style = [
    styles.row, styles.rounded,
    { paddingLeft: left, alignItems: "flex-start" as const, paddingTop: padTop, paddingBottom: padTop },
    selected ? styles.selected : hovered && { backgroundColor: theme.colors.surface1 },
  ];
  const contents = (
    <>
      <TreeGuides
        depth={depth}
        last={last}
        guides={guides}
        step={step}
        baseIndent={base}
        theme={theme}
        emphasized={selected || hovered}
        rowGap={tree ? RELATION_ROW_GAP : 0}
        at={at}
        stem={stem}
      />
      {look.showStatusDots && (
        <View style={{ height: look.line, justifyContent: "center" }}>
          <StatusDot inTree theme={theme} color={indicatorColor(indicator, theme)} running={indicator === "running"} />
        </View>
      )}
      <AgentName title={title} detail={detail} theme={theme} selected={selected} hovered={hovered} small />
    </>
  );
  if (!action) return <View style={style}>{contents}</View>;
  return (
    <Pressable
      {...sidebarNavProps({ pgNav: "", pgAgent: action.key })}
      accessibilityRole="button"
      accessibilityLabel={t(action.parent ? "relation.openParent" : "workspace.open", { name: title })}
      accessibilityHint={[indicator === "done" ? null : t(`status.${indicator}`), detail].filter(Boolean).join(", ") || undefined}
      accessibilityState={{ selected }}
      onPress={action.open}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={style}
    >
      {contents}
    </Pressable>
  );
}

function RelatedWorkspaceRow({
  tabs,
  reference,
  indent,
  rowIndex,
  related,
  singleRoot,
  activeRootKey,
  sidebar,
  onMenu,
  onArchive,
  onOpen,
  showProject = false,
}: {
  reference: WorkspaceRef;
  indent: number;
  rowIndex?: number;
  tabs?: WorkspaceTabs;
  related: readonly AgentRef[];
  singleRoot: boolean;
  activeRootKey: string | undefined;
  sidebar: RelationshipActions;
  onMenu: (ref: WorkspaceRef) => void;
  onArchive?: (ref: WorkspaceRef, confirm: boolean) => void;
  onOpen?: (openDefault: () => void) => void;
  showProject?: boolean;
}) {
  const { model, view } = sidebar;
  const highlightedKey = useHighlightedRelatedKey(
    model,
    sidebar.activeAgentKey,
    sidebar.hoverStore,
    related,
    activeRootKey,
  );
  const relatedKeys = useMemo(() => related.map((item) => item.key), [related]);
  const relatedKeysRef = useRef<readonly string[]>(relatedKeys);
  useEffect(() => {
    const prev = relatedKeysRef.current;
    relatedKeysRef.current = relatedKeys;
    const nextSet = new Set(relatedKeys);
    for (const key of prev) {
      if (!nextSet.has(key)) sidebar.hoverStore.unhover(key);
    }
  }, [relatedKeys, sidebar.hoverStore]);
  useEffect(
    () => () => {
      for (const key of relatedKeysRef.current) sidebar.hoverStore.unhover(key);
    },
    [sidebar.hoverStore],
  );

  const { showRelations, relationColor } = useLook();
  // A local-only root needs a keyboard anchor, but cannot represent a rail.
  const railRoots = showRelations
    ? related.filter((item) => model.parents.has(item.key) || model.children.has(item.key))
    : [];
  const candidates = railRoots.length ? railRoots : related;
  const primary =
    candidates.find((item) => item.key === highlightedKey) ??
    candidates.find((item) => item.key === activeRootKey) ??
    candidates[0]!;
  const count = showRelations ? model.children.get(primary.key)?.length ?? 0 : 0;
  const highlighted = showRelations && highlightedKey !== null;

  return (
    <RelationAnchor agentKeys={relatedKeys} rowIndex={rowIndex} sidebar={sidebar}>
      <WorkspaceRow
        reference={reference}
        indent={indent}
        view={view}
        onMenu={onMenu}
        onArchive={onArchive}
        onOpen={onOpen}
        showProject={showProject}
        tabs={tabs}
        relation={{
          key: primary.key,
          highlighted,
          open: singleRoot ? () => sidebar.open(primary) : () => view.navigation.openWorkspace(reference),
          onHover: (hover) => (hover ? sidebar.hoverStore.hover(primary.key) : sidebar.hoverStore.unhover(primary.key)),
          trailing:
            count > 0 ? (
              <ChildBadge
                count={count}
                familyHex={relationColor ?? familyColor(primary.key)}
                highlighted={highlighted}
                theme={view.theme}
              />
            ) : null,
        }}
      />
    </RelationAnchor>
  );
}

export function RelationshipWorkspace({
  folded,
  onToggle,
  reference,
  indent,
  rowIndex,
  sidebar,
  onMenu,
  onArchive,
  showProject = false,
}: {
  folded: boolean;
  onToggle: () => void;
  reference: WorkspaceRef;
  indent: number;
  rowIndex?: number;
  sidebar: RelationshipActions;
  onMenu: (ref: WorkspaceRef) => void;
  onArchive?: (ref: WorkspaceRef, confirm: boolean) => void;
  showProject?: boolean;
}) {
  const { model, view } = sidebar;
  const look = useLook();
  const roots = model.byWorkspace.get(reference.key) ?? [];
  const rows = model.tabRows.get(reference.key);
  const activeKey = view.active.agent?.key;
  const activeRoot = activeKey ? model.rootOf.get(activeKey) : undefined;
  const activeRootKey = activeKey ? activeRoot?.key ?? activeKey : undefined;
  const { focusedSubagentParent } = useViewActions();
  // The active agent can be null or the owner on a provider panel. Read the
  // focused tab on click, even if its finished worker has already left the list.
  const onOpen = view.active.workspace?.key === reference.key
    ? (openDefault: () => void) => {
        const parentId = focusedSubagentParent?.(reference.id);
        const panelRoot = parentId ? roots.find((root) => root.id === parentId) : undefined;
        const activeTabRoot = activeRoot && activeRoot.key !== activeKey
          ? roots.find((root) => root.key === activeRoot.key)
          : undefined;
        const target = panelRoot ?? activeTabRoot;
        if (target) sidebar.open(target);
        else openDefault();
      }
    : undefined;
  const tabs = rows ? {
    count: rows.length,
    expanded: !folded,
    selected: !!activeKey && model.tabParents.has(activeKey) && model.workspaces.get(activeKey) === reference.key,
    toggle: onToggle,
  } : undefined;
  // Register only the workspace row as the endpoint for cross-workspace rails.
  // Local rows get their own anchors for keyboard focus and scrolling.
  const related = roots.filter((agent) =>
    model.tabChildren.has(agent.key) ||
    (look.showRelations && (model.parents.has(agent.key) || model.children.has(agent.key))),
  );
  const shared = { reference, indent, tabs, onMenu, onArchive, onOpen, showProject };
  return (
    <>
      {related.length ? (
        <RelatedWorkspaceRow
          {...shared}
          rowIndex={rowIndex}
          related={related}
          singleRoot={roots.length === 1}
          activeRootKey={activeRootKey}
          sidebar={sidebar}
        />
      ) : (
        <WorkspaceRow {...shared} view={view} />
      )}
      {!folded && rows?.map((row) => model.providers.has(row.agent.key)
        ? <ProviderRow key={row.agent.key} row={row} indent={indent} sidebar={sidebar} />
        : <WorkspaceTabRow key={row.agent.key} row={row} indent={indent} sidebar={sidebar} />
      )}
    </>
  );
}

/**
 * Row order for By relation, from the Sort setting. Name: by the agent's title, untitled agents
 * last. Created and Last prompt: by the agent's workspace in By project order, newest agent first.
 */
function useRelationOrder(model: AgentRelationships): (left: AgentRef, right: AgentRef) => number {
  const look = useLook();
  const sort = look.workspaceSort;
  const workspaces = useWorkspaces({ orderBy: compareWorkspaceTimes(sort === "name" ? "created" : sort) });
  const agents = useAgents({
    orderBy: sort === "name" ? compareAgentTitles : ["createdAt", "desc"],
  });
  return useMemo(() => {
    const workspaceRank = new Map(workspaces.map((ref, index) => [ref.key, index]));
    const agentRank = new Map(agents.map((ref, index) => [ref.key, index]));
    const rank = (ranks: ReadonlyMap<string, number>, key: string | undefined) =>
      (key === undefined ? undefined : ranks.get(key)) ?? Number.MAX_SAFE_INTEGER;
    const byWorkspace = (left: AgentRef, right: AgentRef) =>
      sort === "name" ? 0 : rank(workspaceRank, model.workspaces.get(left.key)) - rank(workspaceRank, model.workspaces.get(right.key));
    return (left, right) => byWorkspace(left, right) || rank(agentRank, left.key) - rank(agentRank, right.key);
  }, [agents, model, sort, workspaces]);
}

function compareAgentTitles(left: PluginAgentSnapshot, right: PluginAgentSnapshot): number {
  if (!left.title || !right.title) return Number(!left.title) - Number(!right.title);
  return left.title.localeCompare(right.title);
}

export function RelationshipsList({
  sidebar,
  hostLabel,
}: {
  sidebar: RelationshipActions;
  hostLabel?: (hostId: string) => string;
}) {
  const { theme, layout } = sidebar.view;
  const styles = useRowStyles(theme);
  const t = useT();
  const order = useRelationOrder(sidebar.model);
  const nodes = useMemo(() => relationshipRows(sidebar.model, order), [order, sidebar.model]);
  if (!nodes.length) return <Text style={[styles.detail, { padding: 12 }]}>{t("relation.empty")}</Text>;
  const base = layout.compact ? 10 : 12;
  const step = layout.compact ? 12 : 14;
  return (
    <View style={{ paddingTop: 4, gap: RELATION_ROW_GAP }}>
      {nodes.map(({ agent, depth, last, guides }, index) => {
        // Rows come parent first, so a deeper next row is this row's first child.
        const stem = (nodes[index + 1]?.depth ?? 0) > depth;
        return sidebar.model.providers.has(agent.key) ? (
          <ProviderRow
            key={agent.key}
            row={{ agent, depth, last, guides }}
            indent={base}
            tree
            stem={stem}
            sidebar={sidebar}
          />
        ) : (
          <AgentRow
            key={agent.key}
            agent={agent}
            sidebar={sidebar}
            indent={base + Math.min(4, depth) * step}
            last={last}
            branchDepth={depth}
            guides={guides}
            treeStep={step}
            treeBase={base}
            stem={stem}
            hostLabel={hostLabel}
          />
        );
      })}
    </View>
  );
}
