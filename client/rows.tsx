import type { PluginWorkspaceSnapshot, WorkspaceIndicator } from "@getpaseo/plugin";
import {
  openExternalUrl,
  useWorkspace,
  useWorkspaces,
  useProject,
  type PluginSidebarViewProps,
  type ProjectRef,
  type WorkspaceRef,
} from "@getpaseo/plugin/client";
import { Icon, TextInput } from "@getpaseo/plugin/client/ui";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { useDrag, useDragHandle, useDragSlot } from "./drag";
import { DecorIcon, useDecorations } from "./decor";
import { useT } from "./i18n";
import { useLook, type Look } from "./look";
import { isDark, LabelChip, labelKey, useLabelCatalog } from "./labels";
import { compactTimeAgo, compareWorkspaceTimes, mostUrgent } from "./model";
import { usePullRequest, type CheckSummary, type PullRequest } from "./pull-requests";
import { ProjectIcon } from "./project-icon";
import { isPet, RunningSpinner } from "./running-spinner";
import { sidebarNavProps } from "./web";
import type { ProjectGroup } from "../shared/settings";

type Theme = PluginSidebarViewProps["theme"];

export function rowStyles(theme: Theme, look: Look) {
  return {
    row: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      minHeight: look.row,
      paddingRight: 8,
      gap: 6,
    },
    header: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      minHeight: look.header,
      paddingLeft: 8,
      paddingRight: 8,
      // Space between groups comes from spacers in the list, so the first group stays at the top.
      marginTop: 2,
      gap: 6,
    },
    groupName: {
      flex: 1,
      color: theme.colors.foreground,
      fontSize: look.text,
      lineHeight: look.line,
      fontWeight: look.boldGroupNames ? ("600" as const) : ("400" as const),
    },
    mutedHeading: {
      flex: 1,
      color: theme.colors.foregroundMuted,
      fontSize: look.small,
      lineHeight: look.smallLine,
      fontWeight: "600" as const,
    },
    // Project and workspace names follow the app's own sidebar rows.
    projectName: {
      flex: 1,
      color: theme.colors.foregroundMuted,
      fontSize: look.text,
      lineHeight: look.line,
      fontWeight: "400" as const,
    },
    workspaceName: { flex: 1, color: theme.colors.foreground, fontSize: look.text, lineHeight: look.line, opacity: 0.76 },
    detail: { color: theme.colors.foregroundMuted, fontSize: look.small, lineHeight: look.smallLine },
    hint: {
      color: theme.colors.foregroundMuted,
      fontSize: look.small,
      lineHeight: look.smallLine,
      fontStyle: "italic" as const,
    },
    input: {
      flex: 1,
      color: theme.colors.foreground,
      fontSize: look.text,
      lineHeight: look.line,
      paddingVertical: 2,
      paddingHorizontal: 6,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: theme.colors.accent,
      backgroundColor: theme.colors.surface1,
    },
    // The border token is the closest plugin token to the app's own selected-row fill.
    selected: { backgroundColor: theme.colors.border },
    rounded: { borderRadius: 6, marginHorizontal: 4 },
  };
}

export function useRowStyles(theme: Theme) {
  const look = useLook();
  return useMemo(() => rowStyles(theme, look), [theme, look]);
}

export function ActionButton({
  icon,
  label,
  color,
  size,
  onPress,
  onHoverIn,
}: {
  icon: string;
  label: string;
  color: string;
  size: number;
  onPress: () => void;
  /** Entering a child counts as leaving the row on web, so the button re-asserts the hover. */
  onHoverIn: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      onPress={onPress}
      onHoverIn={onHoverIn}
      style={{ padding: 3, borderRadius: 4 }}
    >
      <Icon name={icon} size={size} color={color} />
    </Pressable>
  );
}

/**
 * Row buttons stay mounted and only fade, so a click never lands on the row because the
 * button vanished mid-hover. The detail (count or +/−) keeps its place in the layout; the
 * buttons float over it on hover. `slots` reserves room for the buttons when the detail is short.
 */
export function RowActions({
  show,
  detail,
  slots,
  iconSize,
  children,
}: {
  show: boolean;
  detail: ReactNode;
  slots: number;
  iconSize: number;
  children: ReactNode;
}) {
  const button = iconSize + 6;
  return (
    <View
      style={{
        minWidth: slots * button,
        minHeight: button,
        alignItems: "flex-end",
        justifyContent: "center",
      }}
    >
      {detail !== null ? <View style={{ opacity: show ? 0 : 1 }}>{detail}</View> : null}
      <View
        style={{
          position: "absolute",
          right: 0,
          top: 0,
          bottom: 0,
          flexDirection: "row",
          alignItems: "center",
          opacity: show ? 1 : 0,
        }}
      >
        {children}
      </View>
    </View>
  );
}

/**
 * True when the browser's main pointer cannot hover, as on phones and tablets. Called on the
 * global object itself because a detached `matchMedia` throws in browsers.
 */
const CANNOT_HOVER = (() => {
  const target = globalThis as { matchMedia?: (query: string) => { matches: boolean } };
  return typeof target.matchMedia === "function" && target.matchMedia("(hover: none)").matches;
})();

/**
 * Hover state for row actions. Wherever hover cannot happen (narrow layouts, the native apps,
 * touch-only browsers such as a tablet) the actions always show, because they stay pressable
 * while faded and would otherwise be invisible buttons.
 */
function useHover(layout: PluginSidebarViewProps["layout"]) {
  const alwaysShow = !canHover(layout);
  const [hovered, setHovered] = useState(false);
  const onHoverIn = useCallback(() => setHovered(true), []);
  const onHoverOut = useCallback(() => setHovered(false), []);
  return { show: alwaysShow || hovered, hovered, canHover: !alwaysShow, onHoverIn, onHoverOut };
}

/**
 * False on narrow layouts, in the native apps and in touch-only browsers. Hover-only buttons such
 * as Archive are left out there: those layouts show row buttons all the time.
 */
export function canHover(layout: PluginSidebarViewProps["layout"]): boolean {
  return !layout.compact && layout.platform === "web" && !CANNOT_HOVER;
}

/** Archiving stops a run in progress, so these states ask first, as Paseo does. */
export function isBusyIndicator(indicator: string | null | undefined): boolean {
  return indicator === "running" || indicator === "needs_input";
}

/**
 * A group or project name being edited in its row. The field is uncontrolled so IME composition
 * stays native, and it keeps the name it started from if the name changes meanwhile. Submit and
 * blur both save; Escape cancels.
 */
function NameField({
  initial,
  label,
  theme,
  onSubmit,
  onCancel,
}: {
  initial: string;
  label: string;
  theme: Theme;
  onSubmit: (name: string) => void;
  onCancel: () => void;
}) {
  const styles = useRowStyles(theme);
  const [start] = useState(initial);
  const draft = useRef(initial);
  const submit = () => onSubmit(draft.current);
  return (
    <TextInput
      accessibilityLabel={label}
      autoFocus
      selectTextOnFocus
      autoCapitalize="none"
      autoCorrect={false}
      // Avoid sending intermediate IME text back to the native input.
      defaultValue={start}
      onChangeText={(text) => {
        draft.current = text;
      }}
      onSubmitEditing={submit}
      onBlur={submit}
      onKeyPress={(event) => {
        if (event.nativeEvent.key === "Escape") onCancel();
      }}
      placeholder={label}
      placeholderTextColor={theme.colors.foregroundMuted}
      style={styles.input}
    />
  );
}

export function GroupHeader({
  group,
  statusKeys,
  count,
  collapsed,
  renaming,
  dragging,
  view,
  onToggle,
  onStartRename,
  onRename,
  onCancelRename,
  onDelete,
}: {
  group: ProjectGroup;
  /** Ref keys of the group's projects and their sub-projects. */
  statusKeys: readonly string[];
  count: number;
  collapsed: boolean;
  renaming: boolean;
  dragging: boolean;
  view: PluginSidebarViewProps;
  onToggle: (id: string) => void;
  onStartRename: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onCancelRename: () => void;
  onDelete: (id: string) => void;
}) {
  const look = useLook();
  const styles = useRowStyles(view.theme);
  const controller = useDrag();
  const slotRef = useDragSlot(`g:${group.id}`, { kind: "group", groupId: group.id });
  const hover = useHover(view.layout);
  const muted = view.theme.colors.foregroundMuted;
  const t = useT();
  const decorations = useDecorations();
  const decoration = decorations.get("groups", group.id);
  const decorate = useCallback(() => {
    if (controller.recentlyDropped()) return;
    decorations.open({ kind: "groups", key: group.id, name: group.name });
  }, [controller, decorations, group.id, group.name]);
  const members = useMemo(() => new Set(statusKeys), [statusKeys]);
  const inside = (item: PluginWorkspaceSnapshot) => members.has(item.project.key) && isListed(item, look);
  const status = useFoldedStatus(collapsed && look.showFoldedStatus ? inside : null);
  const holdsActive = useHoldsActive(view, collapsed ? inside : null);

  const toggle = useCallback(() => {
    if (controller.recentlyDropped()) return;
    onToggle(group.id);
  }, [controller, onToggle, group.id]);
  const handle = useDragHandle({ kind: "group", id: group.id, label: group.name }, toggle);

  const beginRename = useCallback(() => onStartRename(group.id), [group.id, onStartRename]);

  if (renaming) {
    return (
      <View ref={slotRef} style={styles.header}>
        <Icon name="FolderPen" size={look.icon} color={muted} />
        <NameField
          initial={group.name}
          label={t("group.nameLabel")}
          theme={view.theme}
          onSubmit={(name) => onRename(group.id, name)}
          onCancel={onCancelRename}
        />
      </View>
    );
  }

  return (
    <View ref={slotRef} {...handle.pressCapture} style={dragging ? { opacity: 0.4 } : undefined}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(collapsed ? "common.expand" : "common.collapse", { name: group.name })}
        accessibilityState={{ expanded: !collapsed }}
          {...sidebarNavProps({ pgNav: "" })}
          accessibilityHint={t("group.dragHint")}
        onPress={toggle}
        onLongPress={handle.onLongPress}
        onPressOut={handle.onPressOut}
        onHoverIn={hover.onHoverIn}
        onHoverOut={hover.onHoverOut}
        style={styles.header}
      >
        {holdsActive ? <ActiveFill theme={view.theme} inset={4} /> : null}
        <Icon name={collapsed ? "ChevronRight" : "ChevronDown"} size={look.icon - 1} color={muted} />
        <Badged status={status} theme={view.theme} reserve={look.showFoldedStatus}>
          {decoration.icon ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("group.decorate", { name: group.name })}
              onPress={decorate}
            >
              <DecorIcon
                icon={decoration.icon}
                fallback={null}
                color={decoration.color ?? muted}
                size={look.icon}
              />
            </Pressable>
          ) : null}
        </Badged>
        <Text
          selectable={false}
          numberOfLines={1}
          style={[styles.groupName, decoration.color ? { color: decoration.color } : null]}
        >
          {group.name}
        </Text>
        <RowActions
          show={hover.show}
          slots={3}
          iconSize={look.icon}
          detail={
            <Text selectable={false} style={styles.detail}>
              {count}
            </Text>
          }
        >
          <ActionButton
            icon="Palette"
            label={t("group.decorate", { name: group.name })}
            color={muted}
            size={look.icon}
            onPress={decorate}
            onHoverIn={hover.onHoverIn}
          />
          <ActionButton
            icon="Pencil"
            label={t("group.rename", { name: group.name })}
            color={muted}
            size={look.icon}
            onPress={beginRename}
            onHoverIn={hover.onHoverIn}
          />
          <ActionButton
            icon="Trash2"
            label={t("group.delete", { name: group.name })}
            color={muted}
            size={look.icon}
            onPress={() => onDelete(group.id)}
            onHoverIn={hover.onHoverIn}
          />
        </RowActions>
      </Pressable>
    </View>
  );
}

/** A small host name after a project name, so projects of different hosts can be told apart. */
export function HostTag({ label, theme }: { label: string; theme: Theme }) {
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

export function UngroupedHeader({
  projects,
  count,
  collapsed,
  view,
  onToggle,
  hostId = null,
  hostLabel = null,
}: {
  /** Ref keys of the projects in no group and their sub-projects. */
  projects: readonly string[];
  count: number;
  collapsed: boolean;
  view: PluginSidebarViewProps;
  onToggle: () => void;
  /** Set when Ungrouped is split by host: this section holds that host's projects. */
  hostId?: string | null;
  hostLabel?: string | null;
}) {
  const look = useLook();
  const styles = useRowStyles(view.theme);
  const t = useT();
  const slotRef = useDragSlot(hostId ? `ungrouped:${hostId}` : "ungrouped", { kind: "ungrouped", hostId });
  const title = hostLabel ? `${t("sidebar.ungrouped")} · ${hostLabel}` : t("sidebar.ungrouped");
  const controller = useDrag();
  const muted = view.theme.colors.foregroundMuted;
  const toggle = useCallback(() => {
    if (controller.recentlyDropped()) return;
    onToggle();
  }, [controller, onToggle]);
  const members = useMemo(() => new Set(projects), [projects]);
  const inside = (item: PluginWorkspaceSnapshot) => members.has(item.project.key) && isListed(item, look);
  const status = useFoldedStatus(collapsed && look.showFoldedStatus ? inside : null);
  const holdsActive = useHoldsActive(view, collapsed ? inside : null);
  return (
    <View ref={slotRef}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(collapsed ? "common.expand" : "common.collapse", { name: title })}
        accessibilityState={{ expanded: !collapsed }}
        {...sidebarNavProps({ pgNav: "" })}
        onPress={toggle}
        style={styles.header}
      >
        {holdsActive ? <ActiveFill theme={view.theme} inset={4} /> : null}
        <Icon name={collapsed ? "ChevronRight" : "ChevronDown"} size={look.icon - 1} color={muted} />
        <Badged status={status} theme={view.theme} reserve={look.showFoldedStatus}>
          {null}
        </Badged>
        <Text selectable={false} numberOfLines={1} style={styles.mutedHeading}>
          {title}
        </Text>
        <Text selectable={false} style={styles.detail}>
          {count}
        </Text>
      </Pressable>
    </View>
  );
}

export function EmptyGroupRow({ groupId, view }: { groupId: string; view: PluginSidebarViewProps }) {
  const look = useLook();
  const styles = useRowStyles(view.theme);
  const t = useT();
  const slotRef = useDragSlot(`e:${groupId}`, { kind: "empty", groupId });
  return (
    <View ref={slotRef} style={[styles.row, { paddingLeft: look.emptyIndent }]}>
      <Text selectable={false} style={styles.hint}>
        {t("sidebar.dropHere")}
      </Text>
    </View>
  );
}

const INDICATOR_COLOR = {
  running: "accent",
  needs_input: "statusWarning",
  failed: "statusDanger",
  attention: "statusSuccess",
} as const;

/** The status dot color for an indicator; transparent when done. */
export function indicatorColor(indicator: WorkspaceIndicator, theme: Theme): string {
  return indicator === "done" ? "transparent" : theme.colors[INDICATOR_COLOR[indicator]];
}

/** Width of the status dot's slot. A pet needs room to hop; tree lines center on this slot. */
export function statusSlotWidth(runningIndicator: Look["runningIndicator"]): number {
  return isPet(runningIndicator) ? 22 : 12;
}

export function StatusDot({ color, running = false, theme, inTree = false }: {
  color: string;
  running?: boolean;
  theme: Theme;
  inTree?: boolean;
}) {
  const { runningIndicator, runningColor } = useLook();
  // Use the existing indent in project rows. Tree rows need the indent for their guides.
  const slot = isPet(runningIndicator)
    ? { width: statusSlotWidth(runningIndicator), marginLeft: inTree ? 0 : -11, marginRight: 1 }
    : { width: statusSlotWidth(runningIndicator) };
  return (
    <View
      pointerEvents="none"
      style={{ ...slot, height: 12, flexShrink: 0, alignItems: "center", justifyContent: "center" }}
    >
      {running ? (
        <RunningSpinner color={runningColor ?? (isPet(runningIndicator) ? theme.colors.foreground : color)} size={12} kind={runningIndicator} />
      ) : (
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />
      )}
    </View>
  );
}

/** A workspace that appears under its project row. */
export function isListed(
  item: PluginWorkspaceSnapshot,
  look: Pick<Look, "showPinned" | "showBackground">,
): boolean {
  // Pinned workspaces live in the Pinned section unless the user hid it.
  return (!look.showPinned || !item.pinnedAt) && (look.showBackground || !item.background) && !item.archivingAt;
}

/** Whether a project row has any workspaces or sub-projects listed beneath it. */
export function hasListedRows(listedWorkspaces: number, subProjects: number): boolean {
  return listedWorkspaces > 0 || subProjects > 0;
}

const NOOP = () => {};

/**
 * Most urgent workspace status for a folded row, or "done" when `where` is null.
 * Grouping by indicator returns only the statuses present, not every workspace.
 */
function useFoldedStatus(where: ((item: PluginWorkspaceSnapshot) => boolean) | null): WorkspaceIndicator {
  const groups = useWorkspaces({ where: where ?? (() => false), groupBy: (item) => item.indicator });
  return mostUrgent(groups.map((group) => group.key));
}

/** True when the open workspace matches `where`, so a folded row can show it is inside. */
function useHoldsActive(
  view: PluginSidebarViewProps,
  where: ((item: PluginWorkspaceSnapshot) => boolean) | null,
): boolean {
  const key = view.active.workspace?.key;
  const hits = useWorkspaces({ where: (item) => !!where && item.ref.key === key && where(item) });
  return hits.length > 0;
}

/**
 * A half-strength selected fill behind a folded row that hides the open workspace. `inset` matches
 * the selected workspace row's side margin on rows that have none of their own.
 */
function ActiveFill({ theme, inset }: { theme: Theme; inset: number }) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        top: 0,
        bottom: 0,
        left: inset,
        right: inset,
        borderRadius: 6,
        backgroundColor: theme.colors.border,
        opacity: 0.5,
      }}
    />
  );
}

/**
 * Paseo's folded-project badge: alert for input, spinner for running, dot otherwise.
 * `backdrop` cuts it out of the icon it sits on.
 */
function StatusBadge({
  status,
  theme,
  backdrop,
}: {
  status: WorkspaceIndicator;
  theme: Theme;
  backdrop: boolean;
}) {
  const t = useT();
  const { runningIndicator, runningColor } = useLook();
  if (status === "done") return null;
  const color = theme.colors[INDICATOR_COLOR[status]];
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={t(`status.${status}`)}
      pointerEvents="none"
      style={{
        width: 12,
        height: 12,
        borderRadius: 6,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: backdrop ? theme.colors.surface0 : undefined,
      }}
    >
      {status === "running" ? (
        <RunningSpinner color={runningColor ?? (isPet(runningIndicator) ? theme.colors.foreground : color)} size={10} kind={runningIndicator} />
      ) : status === "needs_input" ? (
        <Icon name="CircleAlert" size={11} color={color} />
      ) : (
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />
      )}
    </View>
  );
}

/**
 * Puts the status badge on the icon's lower right corner, like Paseo. Without an icon the badge
 * takes the icon's place, in a slot kept while `reserve` is on so the name never shifts.
 */
export function Badged({
  status,
  theme,
  reserve,
  children,
}: {
  status: WorkspaceIndicator;
  theme: Theme;
  reserve: boolean;
  children: ReactNode;
}) {
  if (!children) {
    return reserve ? (
      <View style={{ width: 12, height: 12 }}>
        <StatusBadge status={status} theme={theme} backdrop={false} />
      </View>
    ) : null;
  }
  if (status === "done") return <>{children}</>;
  return (
    <View>
      {children}
      <View pointerEvents="none" style={{ position: "absolute", right: -4, bottom: -4 }}>
        <StatusBadge status={status} theme={theme} backdrop />
      </View>
    </View>
  );
}

export interface WorkspaceTabs {
  count: number;
  expanded: boolean;
  selected: boolean;
  toggle(): void;
}

export function TabDisclosure({ tabs, name, theme }: {
  tabs: WorkspaceTabs;
  name: string;
  theme: Theme;
}) {
  const look = useLook();
  const t = useT();
  const styles = useRowStyles(theme);
  return (
    <Pressable
      {...sidebarNavProps({ pgNav: "" })}
      accessibilityRole="button"
      accessibilityLabel={t(tabs.expanded ? "relation.collapseTabs" : "relation.expandTabs", {
        name, count: tabs.count,
      })}
      accessibilityState={{ expanded: tabs.expanded }}
      aria-expanded={tabs.expanded}
      hitSlop={3}
      onPress={(event) => { event?.stopPropagation(); tabs.toggle(); }}
      style={({ pressed }) => ({
        flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 3,
        paddingHorizontal: 4, minHeight: look.row - 4, minWidth: 30, borderRadius: 5,
        backgroundColor: pressed ? theme.colors.surface2 : undefined,
      })}
    >
      <Text style={styles.detail}>{tabs.count}</Text>
      <Icon name={tabs.expanded ? "ChevronDown" : "ChevronRight"} size={look.icon} color={theme.colors.foregroundMuted} />
    </Pressable>
  );
}

export function useRowWorkspace(reference: WorkspaceRef, showProject: boolean) {
  const look = useLook();
  return useWorkspace(reference, (item) => ({
    title: (look.workspaceTitle === "branch" ? item.branch : null) ?? item.title ?? item.name,
    indicator: item.indicator,
    indicatorLabel: item.indicatorLabel,
    additions: item.diffStat?.additions ?? 0,
    deletions: item.diffStat?.deletions ?? 0,
    project: showProject ? item.projectDisplayName : null,
    branch: item.branch,
    labels: item.labels,
    enteredAt: item.statusEnteredAt,
    worktree: item.kind === "worktree",
  }));
}

// Add two points above and below just the single-line workspace title.
export function workspaceRowHeight(look: Look, hasDetails: boolean) {
  return hasDetails ? look.row : look.row + 4;
}

export function WorkspaceRow({
  reference,
  indent,
  view,
  onMenu,
  onArchive,
  onOpen,
  relation,
  tabs,
  showProject = false,
}: {
  reference: WorkspaceRef;
  indent: number;
  view: PluginSidebarViewProps;
  onMenu: (reference: WorkspaceRef) => void;
  /** `confirm` is true for a worktree or a run in progress, which archive only after asking. */
  onArchive?: (reference: WorkspaceRef, confirm: boolean) => void;
  onOpen?: (openDefault: () => void) => void;
  tabs?: WorkspaceTabs;
  relation?: {
    key: string;
    highlighted: boolean;
    open(): void;
    onHover(hovered: boolean): void;
    trailing: ReactNode;
  };
  showProject?: boolean;
}) {
  const look = useLook();
  const styles = useRowStyles(view.theme);
  const hover = useHover(view.layout);
  const t = useT();
  const nameColor = useDecorations().get("workspaces", reference.key).color;
  const workspace = useRowWorkspace(reference, showProject);
  const open = useCallback(() => view.navigation.openWorkspace(reference), [view.navigation, reference]);
  const meta = useWorkspaceMeta(reference, workspace);
  const openDefault = relation?.open ?? open;
  if (!workspace) return null;
  const active = view.active.workspace?.key === reference.key && !(tabs?.expanded && tabs.selected);
  const color = indicatorColor(workspace.indicator, view.theme);
  const trailing =
    look.trailing === "diff" && (workspace.additions || workspace.deletions) ? (
      <Text selectable={false} numberOfLines={1} style={styles.detail}>
        <Text style={{ color: view.theme.colors.statusSuccess }}>+{workspace.additions}</Text>{" "}
        <Text style={{ color: view.theme.colors.statusDanger }}>−{workspace.deletions}</Text>
      </Text>
    ) : look.trailing === "timestamp" && workspace.enteredAt ? (
      <TimeAgo iso={workspace.enteredAt} style={styles.detail} />
    ) : null;
  const { flex: _fill, ...titleStyle } = styles.workspaceName;
  const archive = hover.canHover ? onArchive : undefined;
  return (
    <Pressable
      {...sidebarNavProps({ pgNav: "", ...(relation ? { pgAgent: relation.key } : {}) })}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={
        workspace.indicatorLabel
          ? t("workspace.openWithStatus", { name: workspace.title, status: workspace.indicatorLabel })
          : t("workspace.open", { name: workspace.title })
      }
      onPress={onOpen ? () => onOpen(openDefault) : openDefault}
      onHoverIn={() => { hover.onHoverIn(); relation?.onHover(true); }}
      onHoverOut={() => { hover.onHoverOut(); relation?.onHover(false); }}
      style={[
        styles.row, styles.rounded, { paddingLeft: indent, minHeight: workspaceRowHeight(look, !!meta) },
        active ? styles.selected : relation?.highlighted && { backgroundColor: view.theme.colors.surface1 },
      ]}
    >
      {look.showStatusDots ? <StatusDot theme={view.theme} color={color} running={workspace.indicator === "running"} /> : null}
      <View style={{ flex: 1, minWidth: 0, paddingVertical: meta ? 3 : 0 }}>
        <Text
          selectable={false}
          numberOfLines={1}
          style={[
            titleStyle,
            nameColor ? { color: nameColor } : null,
            active || hover.hovered ? { opacity: 1 } : null,
          ]}
        >
          {workspace.title}
        </Text>
        {meta && <MetaLine {...meta} theme={view.theme} />}
      </View>
      {tabs && <TabDisclosure tabs={tabs} name={workspace.title} theme={view.theme} />}
      {relation?.trailing}
      <RowActions show={hover.show} slots={archive ? 2 : 1} iconSize={look.icon} detail={trailing}>
        {archive ? (
          <ActionButton
            icon="Archive"
            label={t("workspace.archiveNamed", { name: workspace.title })}
            color={view.theme.colors.foregroundMuted}
            size={look.icon}
            onPress={() => archive(reference, workspace.worktree || isBusyIndicator(workspace.indicator))}
            onHoverIn={hover.onHoverIn}
          />
        ) : null}
        <ActionButton
          icon="Ellipsis"
          label={t("workspace.actions", { name: workspace.title })}
          color={view.theme.colors.foregroundMuted}
          size={look.icon}
          onPress={() => onMenu(reference)}
          onHoverIn={hover.onHoverIn}
        />
      </RowActions>
    </Pressable>
  );
}

function MetaLabelChips({
  hostId,
  labels,
  theme,
}: {
  hostId: string;
  labels: readonly string[];
  theme: Theme;
}) {
  const look = useLook();
  const catalog = useLabelCatalog(hostId);
  return (
    <>
      {labels.map((label) => (
        <LabelChip
          key={`label:${labelKey(label)}`}
          name={label}
          color={catalog.colors.get(labelKey(label))}
          theme={theme}
          fontSize={look.small}
          lineHeight={look.smallLine}
        />
      ))}
    </>
  );
}

/** Match the PR against the actual branch even when the branch text is hidden. */
export function useWorkspaceMeta(
  ref: WorkspaceRef,
  workspace: ReturnType<typeof useRowWorkspace>,
  { project = workspace?.project, title = workspace?.title }: { project?: string | null; title?: string } = {},
) {
  const look = useLook();
  const pr = usePullRequest(ref, workspace?.branch);
  if (!workspace) return null;
  const branch = look.showBranch && workspace.branch && workspace.branch !== title ? workspace.branch : null;
  const labels = look.showLabels ? workspace.labels : [];
  return pr || project || branch || labels.length ? { hostId: ref.hostId, project, branch, labels, pr } : null;
}

// Host 0.21.5 supplies scaled font sizes, newer than the pinned SDK.
function nativeMetaText(theme: Theme & { fontSize?: { sm: number } }) {
  return { fontSize: theme.fontSize?.sm ?? 12, lineHeight: 16, color: theme.colors.foregroundMuted };
}

function pullRequestIcon(state: PullRequest["state"], theme: Theme) {
  switch (state) {
    case "open": return ["GitPullRequest", theme.colors.statusSuccess];
    case "closed": return ["GitPullRequestClosed", theme.colors.statusDanger];
    // PluginTheme omits statusMerged. Use Paseo’s dark and light defaults.
    case "merged": return ["GitMerge", isDark(theme) ? "#a890d5" : "#7347af"];
  }
}

// Paseo 0.21.5 keeps WorkspaceMetaRow private. Use the same host Lucide
// icons and link policy, including the external-link affordance on hover.
export function PullRequestDetails({ pr, theme }: {
  pr: Omit<PullRequest, "url"> & { url?: string };
  theme: Theme;
}) {
  const t = useT();
  const [hovered, setHovered] = useState(false);
  const { colors } = theme;
  const { url } = pr;
  const [name, color] = pullRequestIcon(pr.state, theme);
  const suffix = pr.state === "open" ? "" : " " + t(`pr.${pr.state}`);
  const content = (
    <>
      <Icon name={hovered ? "ExternalLink" : name} size={12} color={hovered ? colors.foreground : color} />
      <Text
        selectable={false}
        numberOfLines={1}
        style={[nativeMetaText(theme), { color: colors.foreground, fontVariant: ["tabular-nums"] }]}
      >
        {pr.number}{suffix}
      </Text>
    </>
  );
  const style = { flexDirection: "row", alignItems: "center", gap: 3, flexShrink: 0 } as const;
  // The settings sample has no destination.
  return (
    <>
      {url ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={t("pr.link", { number: pr.number })}
          hitSlop={4}
          onHoverIn={() => setHovered(true)}
          onHoverOut={() => setHovered(false)}
          onPressIn={(event) => event.stopPropagation()}
          onPress={(event) => {
            event.stopPropagation();
            void openExternalUrl(url).catch(() => {});
          }}
          style={({ pressed }) => [style, pressed && { opacity: 0.82 }]}
        >
          {content}
        </Pressable>
      ) : <View style={style}>{content}</View>}
      {pr.checks && <Checks checks={pr.checks} theme={theme} />}
    </>
  );
}

// The SDK exposes Lucide icons, but no native quarter-filled progress icon.
function checksIcon(checks: CheckSummary) {
  if (checks.state === "passed") return "CircleCheck";
  if (checks.state === "failed") return "CircleX";
  if (!checks.quarters) return "Circle";
  const arc = ["", "0 1 19 12", "0 1 12 19", "1 1 5 12"][checks.quarters];
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="11" stroke="currentColor" stroke-width="2" fill="none"/>
    <path d="M12 12V5A7 7 0 ${arc}Z" fill="currentColor"/></svg>` };
}

function Checks({ checks, theme }: { checks: CheckSummary; theme: Theme }) {
  const t = useT();
  const color = {
    passed: theme.colors.statusSuccess,
    failed: theme.colors.statusDanger,
    running: theme.colors.statusWarning,
  }[checks.state];
  return (
    <View
      accessible
      accessibilityLabel={t(`checks.${checks.state}Accessible`)}
      style={{ flexDirection: "row", alignItems: "center", gap: 3, minWidth: 0, flexShrink: 1 }}
    >
      <Icon icon={checksIcon(checks)} size={12} color={color} />
      <Text selectable={false} numberOfLines={1} style={[nativeMetaText(theme), { color, flexShrink: 1 }]}>
        {t(`checks.${checks.state}`)}
      </Text>
    </View>
  );
}

/** Keep the plugin's original metadata order and spacing on rows without a PR. */
export function MetaLine({
  pr,
  hostId,
  project = null,
  branch,
  labels,
  theme,
}: {
  hostId: string;
  pr?: PullRequest;
  project?: string | null;
  branch: string | null;
  labels: readonly string[];
  theme: Theme;
}) {
  const look = useLook();
  const styles = useRowStyles(theme);
  const detail = pr ? nativeMetaText(theme) : styles.detail;
  const identity = (name: string, icon: string) => (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 3, flexShrink: 1, minWidth: 0 }}>
      <Icon name={icon} size={pr ? 12 : look.small} color={theme.colors.foregroundMuted} />
      <Text selectable={false} numberOfLines={1} style={[detail, { flexShrink: 1 }]}>
        {name}
      </Text>
    </View>
  );
  const projectItem = project && identity(project, "Folder");
  const branchItem = branch && identity(branch, "GitBranch");
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: pr ? 8 : 4, minWidth: 0, overflow: "hidden" }}>
      {pr ? (
        <>
          {branchItem}
          {projectItem}
          <PullRequestDetails pr={pr} theme={theme} />
        </>
      ) : (
        <>
          {projectItem}
          {project && (branch || labels.length) ? <Text style={styles.detail}>·</Text> : null}
          {branchItem}
          {branch && labels.length ? <Text style={styles.detail}>·</Text> : null}
        </>
      )}
      {labels.length ? <MetaLabelChips hostId={hostId} labels={labels} theme={theme} /> : null}
    </View>
  );
}

const MINUTE_MS = 60_000;
const STATIC_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const minuteListeners = new Set<() => void>();
let minuteTimer: ReturnType<typeof setInterval> | null = null;
let minuteNow = Date.now();

function subscribeMinuteClock(listener: () => void): () => void {
  minuteListeners.add(listener);
  if (minuteTimer === null) {
    minuteTimer = setInterval(() => {
      minuteNow = Date.now();
      for (const notify of minuteListeners) notify();
    }, MINUTE_MS);
  }
  return () => {
    minuteListeners.delete(listener);
    if (minuteListeners.size === 0 && minuteTimer !== null) {
      clearInterval(minuteTimer);
      minuteTimer = null;
    }
  };
}

function needsMinuteTick(iso: string, now: number): boolean {
  const time = Date.parse(iso);
  return Number.isFinite(time) && now - time < STATIC_AGE_MS;
}

/** A compact age that keeps itself current via a shared minute clock while under 7 days old. */
export function TimeAgo({ iso, style }: { iso: string; style: object }) {
  const [state, setState] = useState(() => ({ iso, now: Date.now() }));
  const now = state.iso === iso ? state.now : Date.now();
  if (state.iso !== iso) setState({ iso, now });
  const live = needsMinuteTick(iso, now);
  useEffect(() => {
    if (!live) return;
    return subscribeMinuteClock(() => setState((prev) => ({ iso: prev.iso, now: minuteNow })));
  }, [live]);
  return (
    <Text selectable={false} numberOfLines={1} style={style}>
      {compactTimeAgo(iso, now)}
    </Text>
  );
}

export function ProjectBlock({
  reference,
  groupId,
  nested,
  subProjects,
  collapsed,
  dragging,
  pinnedCount = 0,
  view,
  onToggle,
  onMenu,
  renameFrom = null,
  onRename = NOOP,
  onCancelRename = NOOP,
  renderWorkspace,
  hostLabel = null,
  children,
}: {
  reference: ProjectRef;
  groupId: string | null;
  /** Shown under its parent project, one indent step in. */
  nested: boolean;
  /** Ref keys of the projects shown under this one; folding rolls their status up. */
  subProjects: readonly string[];
  collapsed: boolean;
  dragging: boolean;
  /** Number of this project's workspaces currently shown in the Pinned section. */
  pinnedCount?: number;
  view: PluginSidebarViewProps;
  onToggle: (key: string) => void;
  onMenu: (reference: ProjectRef) => void;
  /**
   * While renaming from the project's ⋯ menu, the name it showed then; the name becomes a text
   * field starting from it. Null otherwise.
   */
  renameFrom?: string | null;
  /** Called with the typed name. Submit and blur both call it. */
  onRename?: (reference: ProjectRef, typed: string) => void;
  onCancelRename?: () => void;
  renderWorkspace: (workspace: WorkspaceRef, indent: number, rowIndex?: number) => ReactNode;
  /** Host name shown after the project name when several hosts are connected; null hides it. */
  hostLabel?: string | null;
  /** Sub-project blocks, hidden while folded. */
  children?: ReactNode;
}) {
  const look = useLook();
  const styles = useRowStyles(view.theme);
  const controller = useDrag();
  const project = useProject(reference, (item) => ({ name: item.displayName }));
  const listed = (item: PluginWorkspaceSnapshot) =>
    item.project.key === reference.key && isListed(item, look);
  const workspaces = useWorkspaces({
    where: listed,
    orderBy: look.workspaceSort === "name" ? "name" : compareWorkspaceTimes(look.workspaceSort),
  });
  const expandable = hasListedRows(workspaces.length, subProjects.length);
  const rolledUp = (item: PluginWorkspaceSnapshot) =>
    (item.project.key === reference.key || subProjects.includes(item.project.key)) && isListed(item, look);
  const status = useFoldedStatus(collapsed && look.showFoldedStatus ? rolledUp : null);
  const holdsActive = useHoldsActive(view, collapsed ? rolledUp : null);
  // A sub-project sits where its parent's workspaces start.
  const shift = nested ? look.workspaceIndent - look.projectIndent : 0;
  const name = project?.name ?? reference.id;
  // The name shrinks to fit next to the host tag instead of filling the row, which would push the
  // tag to the far edge. `flex: 0` would collapse it on web, so drop `flex` altogether.
  const { flex: _fill, ...nameBase } = styles.projectName;
  const nameText = { ...nameBase, flexShrink: 1 };
  const slotRef = useDragSlot(`p:${reference.key}`, {
    kind: "project",
    projectKey: reference.key,
    groupId,
  });
  const hover = useHover(view.layout);
  const muted = view.theme.colors.foregroundMuted;
  const t = useT();
  const decorations = useDecorations();
  const decoration = decorations.get("projects", reference.key);
  const decorate = useCallback(() => {
    if (controller.recentlyDropped()) return;
    decorations.open({ kind: "projects", key: reference.key, name });
  }, [controller, decorations, reference.key, name]);
  const toggle = useCallback(() => {
    if (!expandable || controller.recentlyDropped()) return;
    onToggle(reference.key);
  }, [controller, expandable, onToggle, reference.key]);
  const handle = useDragHandle({ kind: "project", key: reference.key, label: name }, expandable ? toggle : NOOP);
  const create = useCallback(() => view.navigation.openProject(reference), [view.navigation, reference]);

  if (!project) return null;
  return (
    // A sub-project is no drop slot of its own: its parent's slot spans it, so a drop next to it
    // lands next to the parent.
    <View ref={nested ? undefined : slotRef} style={dragging ? { opacity: 0.4 } : undefined}>
      {renameFrom !== null ? (
        <View style={[styles.row, styles.rounded, { paddingLeft: look.projectIndent + shift }]}>
          <View style={{ width: look.icon - 1 }} />
          <Icon name="FolderPen" size={look.icon} color={muted} />
          <NameField
            initial={renameFrom}
            label={t("project.nameLabel")}
            theme={view.theme}
            onSubmit={(typed) => onRename(reference, typed)}
            onCancel={onCancelRename}
          />
        </View>
      ) : (
        <View {...handle.pressCapture}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={expandable ? t(collapsed ? "common.expand" : "common.collapse", { name }) : name}
            accessibilityState={expandable ? { expanded: !collapsed } : undefined}
            {...sidebarNavProps({ pgNav: "" })}
            accessibilityHint={t("project.dragHint")}
            onPress={expandable ? toggle : undefined}
            onLongPress={handle.onLongPress}
            onPressOut={handle.onPressOut}
            onHoverIn={hover.onHoverIn}
            onHoverOut={hover.onHoverOut}
            style={[styles.row, styles.rounded, { paddingLeft: look.projectIndent + shift }]}
          >
            {holdsActive ? <ActiveFill theme={view.theme} inset={0} /> : null}
            {expandable ? (
              <Icon name={collapsed ? "ChevronRight" : "ChevronDown"} size={look.icon - 1} color={muted} />
            ) : pinnedCount > 0 ? (
              <View
                accessible
                accessibilityRole="text"
                accessibilityLabel={t("project.pinnedCount", { count: pinnedCount })}
                style={{ width: look.icon - 1, alignItems: "center", justifyContent: "center" }}
              >
                <Icon name="Pin" size={Math.max(9, look.icon - 3)} color={muted} />
              </View>
            ) : (
              <View style={{ width: look.icon - 1 }} />
            )}
            <Badged status={status} theme={view.theme} reserve={look.showFoldedStatus}>
              {decoration.icon || look.showProjectIcons ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("group.decorate", { name })}
                  hitSlop={4}
                  onPress={decorate}
                  onHoverIn={hover.onHoverIn}
                >
                  <ProjectIcon
                    reference={reference}
                    icon={decoration.icon}
                    color={decoration.color ?? muted}
                    size={look.icon}
                  />
                </Pressable>
              ) : null}
            </Badged>
            <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 6, minWidth: 0 }}>
              <Text
                selectable={false}
                numberOfLines={1}
                style={[nameText, decoration.color ? { color: decoration.color } : null]}
              >
                {name}
              </Text>
              {hostLabel ? <HostTag label={hostLabel} theme={view.theme} /> : null}
            </View>
            <RowActions
              show={hover.show}
              slots={3}
              iconSize={look.icon}
              detail={
                collapsed && workspaces.length + subProjects.length ? (
                  <Text selectable={false} style={styles.detail}>
                    {workspaces.length + subProjects.length}
                  </Text>
                ) : null
              }
            >
              <ActionButton
                icon="Palette"
                label={t("group.decorate", { name })}
                color={muted}
                size={look.icon}
                onPress={decorate}
                onHoverIn={hover.onHoverIn}
              />
              <ActionButton
                icon="Plus"
                label={t("project.newWorkspace", { name })}
                color={muted}
                size={look.icon}
                onPress={create}
                onHoverIn={hover.onHoverIn}
              />
              <ActionButton
                icon="Ellipsis"
                label={t("project.actions", { name })}
                color={muted}
                size={look.icon}
                onPress={() => onMenu(reference)}
                onHoverIn={hover.onHoverIn}
              />
            </RowActions>
          </Pressable>
        </View>
      )}
      {collapsed
        ? null
        : workspaces.map((workspace, index) => renderWorkspace(workspace, look.workspaceIndent + shift, index))}
      {collapsed ? null : children}
    </View>
  );
}

export function SectionHeading({ title, view }: { title: string; view: PluginSidebarViewProps }) {
  const styles = useRowStyles(view.theme);
  return (
    <View style={styles.header}>
      <Text accessibilityRole="header" selectable={false} style={styles.mutedHeading}>
        {title}
      </Text>
    </View>
  );
}

export function TextButton({
  icon,
  label,
  view,
  onPress,
}: {
  icon: string;
  label: string;
  view: PluginSidebarViewProps;
  onPress: () => void;
}) {
  const look = useLook();
  const styles = useRowStyles(view.theme);
  const muted = view.theme.colors.foregroundMuted;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.row, styles.rounded, { paddingLeft: 8, paddingRight: 8, minWidth: 0 }]}
    >
      <Icon name={icon} size={look.icon} color={muted} />
      <Text selectable={false} numberOfLines={1} style={[styles.detail, { flexShrink: 1 }]}>
        {label}
      </Text>
    </Pressable>
  );
}
