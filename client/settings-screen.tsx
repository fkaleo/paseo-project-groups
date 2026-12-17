import { useSettings, type PluginSurfaceProps } from "@getpaseo/plugin/client";
import {
  Icon,
  SettingsAction,
  SettingsCard,
  SettingsSection,
  SettingsSelect,
  SettingsSwitch,
} from "@getpaseo/plugin/client/ui";
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  appearanceDocument,
  DENSITIES,
  GROUP_SPACINGS,
  INDENTS,
  LANGUAGES,
  RELATION_WIDTHS,
  ROW_TRAILINGS,
  RUNNING_INDICATORS,
  TEXT_SIZES,
  WORKSPACE_SORTS,
  WORKSPACE_TITLES,
  type AppearanceValues,
  type RunningIndicator,
} from "../shared/settings";
import { PALETTE, Swatch } from "./decor";
import { useT } from "./i18n";
import { LANE_STEP, RAIL_ELBOW_INSET, RelationshipRail } from "./relationship-rail";
import { DEFAULT_APPEARANCE, LookContext, lookFrom, useLook } from "./look";
import { SubagentLine } from "./relationships";
import { Badged, HostTag, PullRequestDetails, rowStyles, StatusDot, TabDisclosure, workspaceRowHeight } from "./rows";
import { isPet, RunningSpinner } from "./running-spinner";
import { LabelChip } from "./labels";
import { useSettingsSaver } from "./save";

/** Each language is named in its own language so it can be found in any locale. */
const LANGUAGE_NAMES = { en: "English", es: "Español", ko: "한국어", "zh-CN": "简体中文" } as const;

type Theme = PluginSurfaceProps["theme"];
const TABS = [
  { key: "activity", icon: "Activity" },
  { key: "lines", icon: "GitBranch" },
  { key: "appearance", icon: "Type" },
  { key: "workspaces", icon: "PanelsTopLeft" },
] as const;
type Tab = (typeof TABS)[number]["key"];

function SettingsTabs({ theme, tab, select, compact }: {
  theme: Theme;
  tab: Tab;
  select: (tab: Tab) => void;
  compact: boolean;
}) {
  const t = useT();
  const { colors } = theme;
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", flexWrap: "wrap", gap: 4, padding: 4, borderRadius: 10, backgroundColor: colors.surface1 }}>
      {TABS.map(({ key, icon }) => {
        const selected = tab === key;
        const color = selected ? colors.foreground : colors.foregroundMuted;
        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            aria-selected={selected}
            accessibilityLabel={t(`settings.${key}`)}
            onPress={() => select(key)}
            style={({ pressed }) => ({
              flexGrow: 1, flexBasis: compact ? "45%" : 0, minWidth: 0, minHeight: compact ? 44 : 36, paddingVertical: 6,
              flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
              borderRadius: 7, backgroundColor: selected || pressed ? colors.surface2 : undefined,
            })}
          >
            {!compact && <Icon name={icon} color={selected ? colors.accent : color} size={16} />}
            <Text style={{ color, fontSize: 13, fontWeight: selected ? "600" : "400", textAlign: "center", flexShrink: 1 }}>
              {t(`settings.${key}`)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function IndicatorPicker({ theme, values, onChange }: {
  theme: Theme;
  values: AppearanceValues;
  onChange: (kind: RunningIndicator) => void;
}) {
  const t = useT();
  const { colors } = theme;
  const [hover, setHover] = useState<RunningIndicator | null>(null);
  const [focus, setFocus] = useState<RunningIndicator | null>(null);
  const visible = values.showStatusDots || values.showFoldedStatus;
  const title = t("settings.runningIndicator");
  const name = (kind: RunningIndicator) => t(`settings.runningIndicators.${kind}`);
  return (
    <SettingsSection title={title} trailing={
      <Text style={{ fontSize: 13, color: colors.foreground, flexShrink: 1 }}>{name(values.runningIndicator)}</Text>
    }>
      <View style={{ gap: 10 }}>
        <View accessibilityRole="radiogroup" accessibilityLabel={title} style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
          {RUNNING_INDICATORS.map((kind) => {
            const selected = values.runningIndicator === kind;
            const previewing = (hover ?? focus) === kind;
            return (
              <Pressable
                key={kind}
                accessibilityRole="radio"
                accessibilityLabel={name(kind)}
                accessibilityState={{ checked: selected }}
                aria-checked={selected}
                onPress={() => { if (!selected) onChange(kind); }}
                onHoverIn={() => setHover(kind)}
                onHoverOut={() => setHover(null)}
                onFocus={() => setFocus(kind)}
                onBlur={() => setFocus(null)}
                style={({ pressed }) => ({
                  flexGrow: 1, flexBasis: 44, height: 60, alignItems: "center", justifyContent: "center",
                  borderRadius: 10, borderWidth: 1.5, borderColor: selected ? colors.accent : colors.border,
                  backgroundColor: selected || pressed || previewing ? colors.surface2 : colors.surface1,
                })}
              >
                <RunningSpinner
                  kind={kind}
                  size={24}
                  color={values.runningColor ?? (isPet(kind) ? colors.foreground : colors.accent)}
                  animate={selected || previewing}
                />
                {selected && (
                  <View style={{ position: "absolute", right: 3, bottom: 3 }}>
                    <Icon name="Check" size={13} color={colors.accent} />
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
        <Text style={{ color: visible ? colors.foregroundMuted : colors.foreground, fontSize: 13, lineHeight: 19 }}>
          {t(visible ? "settings.runningIndicatorHint" : "settings.indicatorHidden")}
        </Text>
      </View>
    </SettingsSection>
  );
}

function ColorPicker({ title, theme, value, onChange }: {
  title: string;
  theme: Theme;
  value: string | null;
  onChange: (color: string | null) => void;
}) {
  const t = useT();
  const choices = [
    { color: null, label: t("decorate.defaultColor") },
    ...PALETTE.map(({ color, name }) => ({ color, label: t(`decorate.colors.${name}`) })),
  ];
  const selected = choices.find((choice) => choice.color === value);
  return (
    <SettingsSection
      title={title}
      trailing={<Text style={{ color: theme.colors.foreground, fontSize: 13 }}>{selected?.label ?? value}</Text>}
    >
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {choices.map(({ color, label }) => (
          <Swatch
            key={color ?? "default"}
            color={color}
            label={label}
            selected={value === color}
            theme={theme}
            onPress={() => { if (value !== color) onChange(color); }}
          />
        ))}
      </View>
    </SettingsSection>
  );
}

function LineWidthPicker({ theme, values, onChange }: {
  theme: Theme;
  values: AppearanceValues;
  onChange: (width: AppearanceValues["relationWidth"]) => void;
}) {
  const t = useT();
  const { colors } = theme;
  const title = t("settings.lineWidth");
  return (
    <SettingsSection title={title}>
      <View accessibilityRole="radiogroup" accessibilityLabel={title} style={{ flexDirection: "row", gap: 6 }}>
        {RELATION_WIDTHS.map((width) => {
          const selected = values.relationWidth === width;
          const label = t("settings.linePixels", { width });
          return (
            <Pressable
              key={width}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ checked: selected }}
              aria-checked={selected}
              onPress={() => { if (!selected) onChange(width); }}
              style={({ pressed }) => ({
                flex: 1, minHeight: 60, gap: 8, justifyContent: "center", alignItems: "center",
                borderRadius: 10, borderWidth: 1.5, borderColor: selected ? colors.accent : colors.border,
                backgroundColor: selected || pressed ? colors.surface2 : colors.surface1,
              })}
            >
              <View style={{ height: 4, justifyContent: "center" }}>
                <View style={{ width: 40, height: width, backgroundColor: values.relationColor ?? colors.foreground, borderRadius: 2 }} />
              </View>
              <Text style={{ fontSize: 13, color: colors.foreground, fontWeight: selected ? "600" : "400" }}>{label}</Text>
              {selected && (
                <View style={{ position: "absolute", right: 4, bottom: 4 }}>
                  <Icon name="Check" size={13} color={colors.accent} />
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
    </SettingsSection>
  );
}

/** Use the actual tree and rail renderers so the preview follows both styles. */
function LinePreview({ theme, compact }: { theme: Theme; compact: boolean }) {
  const t = useT();
  const look = useLook();
  const styles = rowStyles(theme, look);
  const top = look.row / 2;
  const bottom = top + 3 * look.row;
  const indent = look.showRelations ? LANE_STEP + RAIL_ELBOW_INSET + 14 : 14;
  const sample = (name: string) => (
    <View style={[styles.row, { height: look.row, paddingLeft: indent }]}>
      {look.showStatusDots && <StatusDot theme={theme} color={theme.colors.accent} running />}
      <Text numberOfLines={1} style={styles.workspaceName}>{name}</Text>
    </View>
  );
  return (
    <View style={{
      borderRadius: 8, borderWidth: 1, borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface1, paddingVertical: 8,
    }}>
      <View style={styles.header}>
        <Icon name="ChevronDown" size={look.icon - 1} color={theme.colors.foregroundMuted} />
        {look.showProjectIcons && <Icon name="Folder" size={look.icon} color={theme.colors.foregroundMuted} />}
        <Text style={styles.projectName}>my-app</Text>
      </View>
      <View>
        {sample(t("settings.sampleWorkspace"))}
        <SubagentLine row={{ depth: 1, last: false, guides: [] }} indent={indent - 4} compact={compact}
          theme={theme} title={t("settings.sampleTest")} indicator="running" />
        <SubagentLine row={{ depth: 1, last: true, guides: [] }} indent={indent - 4} compact={compact}
          theme={theme} title={t("settings.sampleReview")} indicator="running" />
        {sample("main")}
        {look.showRelations && (
          <RelationshipRail
            theme={theme}
            rails={[{ parentKey: "preview", parent: top, top, bottom, lane: 0, children: [{ key: "main", y: bottom }] }]}
          />
        )}
      </View>
    </View>
  );
}

/** A sample of the sidebar drawn with the chosen values. */
function Preview({ values, theme, compact, showTabs }: {
  values: AppearanceValues;
  theme: Theme;
  compact: boolean;
  showTabs: boolean;
}) {
  const [expanded, setExpanded] = useState(true);
  const t = useT();
  const look = useMemo(() => lookFrom(values), [values]);
  const styles = useMemo(() => rowStyles(theme, look), [theme, look]);
  const muted = theme.colors.foregroundMuted;
  const dot = (color: string, running = false) =>
    look.showStatusDots ? <StatusDot theme={theme} color={color} running={running} /> : null;
  const branch = "fix/login";
  const title = look.workspaceTitle === "branch" ? branch : t("settings.sampleWorkspace");
  const showBranch = look.showBranch && look.workspaceTitle !== "branch";
  const hasDetails = showBranch || values.showPullRequests || look.showLabels;
  const folded = (status: "needs_input" | "running") => (look.showFoldedStatus ? status : "done");
  // Rows read the look from context, so the sample uses the values being chosen.
  return (
    <LookContext.Provider value={look}>
      <View
        style={{
          paddingVertical: 6,
          borderRadius: 8,
          borderWidth: 1,
          borderColor: theme.colors.border,
          backgroundColor: theme.colors.surface1,
        }}
      >
        <View style={styles.header}>
          <Icon name="ChevronDown" size={look.icon - 1} color={muted} />
          <Text style={styles.groupName}>{t("settings.sampleGroup")}</Text>
          <Text style={styles.detail}>2</Text>
        </View>
        <View style={[styles.row, { paddingLeft: look.projectIndent }]}>
          <Icon name="ChevronDown" size={look.icon - 1} color={muted} />
          {look.showProjectIcons ? <Icon name="Folder" size={look.icon} color={muted} /> : null}
          <Text style={styles.projectName}>my-app</Text>
          {look.showHostTags && <HostTag label="Mac" theme={theme} />}
        </View>
        <View style={[styles.row, styles.rounded, styles.selected, {
          paddingLeft: look.workspaceIndent - 4, minHeight: workspaceRowHeight(look, hasDetails),
        }]}>
          {dot(theme.colors.accent, true)}
          <View style={{ flex: 1, minWidth: 0, paddingVertical: 3 }}>
            <Text numberOfLines={1} style={{ color: theme.colors.foreground, fontSize: look.text, lineHeight: look.line }}>
              {title}
            </Text>
            {hasDetails && (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4, minWidth: 0, overflow: "hidden" }}>
                {showBranch && <Icon name="GitBranch" size={look.small} color={muted} />}
                {showBranch && <Text numberOfLines={1} style={[styles.detail, { flexShrink: 1 }]}>{branch}</Text>}
                {values.showPullRequests && (
                  <PullRequestDetails theme={theme} pr={{ number: 42, state: "open", checks: { state: "passed" } }} />
                )}
                {look.showLabels && (
                  <LabelChip name="UI" color="sky" theme={theme} fontSize={look.small} lineHeight={look.smallLine} />
                )}
              </View>
            )}
          </View>
          {showTabs && (
            <TabDisclosure
              tabs={{ count: 2, expanded, selected: false, toggle: () => setExpanded((prev) => !prev) }}
              name={title}
              theme={theme}
            />
          )}
          {look.trailing === "diff" ? (
            <Text style={styles.detail}>
              <Text style={{ color: theme.colors.statusSuccess }}>+42</Text>{" "}
              <Text style={{ color: theme.colors.statusDanger }}>−7</Text>
            </Text>
          ) : look.trailing === "timestamp" ? (
            <Text style={styles.detail}>5m</Text>
          ) : null}
        </View>
        {showTabs && expanded && (
          <>
            <SubagentLine
              row={{ depth: 1, last: false, guides: [] }}
              indent={look.workspaceIndent - 4}
              compact={compact}
              theme={theme}
              title={t("settings.sampleTest")}
              indicator="running"
            />
            <SubagentLine
              row={{ depth: 1, last: true, guides: [] }}
              indent={look.workspaceIndent - 4}
              compact={compact}
              theme={theme}
              title={t("settings.sampleReview")}
              indicator="running"
            />
          </>
        )}
        <View style={[styles.row, { paddingLeft: look.workspaceIndent }]}>
          {dot(theme.colors.statusSuccess)}
          <Text numberOfLines={1} style={styles.workspaceName}>
            main
          </Text>
        </View>
        <View style={[styles.row, { paddingLeft: look.projectIndent }]}>
          <Icon name="ChevronRight" size={look.icon - 1} color={muted} />
          <Badged status={folded("needs_input")} theme={theme} reserve={look.showFoldedStatus}>
            {look.showProjectIcons ? <Icon name="Folder" size={look.icon} color={muted} /> : null}
          </Badged>
          <Text style={styles.projectName}>api-server</Text>
          {look.showHostTags && <HostTag label="Linux" theme={theme} />}
          <Text style={styles.detail}>3</Text>
        </View>
        <View style={{ height: look.groupGap }} />
        <View style={styles.header}>
          <Icon name="ChevronRight" size={look.icon - 1} color={muted} />
          <Badged status={folded("running")} theme={theme} reserve={look.showFoldedStatus}>
            {null}
          </Badged>
          <Text style={styles.groupName}>{t("settings.sampleGroup2")}</Text>
          <Text style={styles.detail}>4</Text>
        </View>
      </View>
    </LookContext.Provider>
  );
}

export function AppearanceSettings({ theme, layout }: PluginSurfaceProps) {
  const [tab, setTab] = useState<Tab>("activity");
  const compact = layout.compact;
  const settings = useSettings(appearanceDocument);
  const saver = useSettingsSaver(settings);
  const t = useT();
  // Shows each change at once and lets a second quick change build on the first one.
  const [pending, setPending] = useState<AppearanceValues | null>(null);
  const revision = settings.status === "ready" ? settings.revision : null;
  useEffect(() => {
    if (!saver.busy()) setPending(null);
  }, [revision, saver]);

  if (settings.status === "loading") {
    return <Text style={{ color: theme.colors.foregroundMuted }}>{t("settings.loading")}</Text>;
  }
  if (settings.status !== "ready") {
    return (
      <SettingsSection title={t("plugin.settingsTitle")}>
        <SettingsCard>
          <SettingsAction
            label={t("settings.readFailed")}
            hint={settings.error}
            actionLabel={t("settings.resetDefaults")}
            onPress={() => void settings.reset()}
          />
        </SettingsCard>
      </SettingsSection>
    );
  }

  const values = pending ?? settings.values;
  const update = (patch: Partial<AppearanceValues>) => {
    const next = { ...values, ...patch };
    setPending(next);
    void saver.save(next).then((saved) => {
      if (!saved) setPending(null);
    });
  };

  return (
    <View style={{ gap: 24 }}>
      <SettingsTabs theme={theme} tab={tab} select={setTab} compact={compact} />
      <View style={compact ? { gap: 16 } : { flexDirection: "row", flexWrap: "wrap", gap: 24 }}>
        <View style={compact ? undefined : { flexBasis: 272, flexGrow: 1, flexShrink: 1, minWidth: 0 }}>
          <SettingsSection title={t("settings.preview")}>
            {tab === "lines" ? (
              <LookContext.Provider value={lookFrom(values)}>
                <LinePreview theme={theme} compact={compact} />
              </LookContext.Provider>
            ) : (
              <Preview values={values} theme={theme} compact={compact} showTabs={tab === "workspaces"} />
            )}
          </SettingsSection>
        </View>
        <View style={[{ gap: 20 }, !compact && { flexBasis: 430, flexGrow: 3, flexShrink: 1, minWidth: 0 }]}>
          {tab === "activity" && (
            <>
              <IndicatorPicker theme={theme} values={values} onChange={(runningIndicator) => update({ runningIndicator })} />
              <ColorPicker title={t("settings.runningColor")} theme={theme}
                value={values.runningColor} onChange={(runningColor) => update({ runningColor })} />
              <SettingsSection title={t("settings.statusLocation")}>
                <SettingsCard>
                  <SettingsSwitch
                    label={t("settings.statusDots")}
                    hint={t("settings.statusDotsHint")}
                    value={values.showStatusDots}
                    onValueChange={(showStatusDots) => update({ showStatusDots })}
                  />
                  <SettingsSwitch
                    label={t("settings.foldedStatus")}
                    hint={t("settings.foldedStatusHint")}
                    value={values.showFoldedStatus}
                    onValueChange={(showFoldedStatus) => update({ showFoldedStatus })}
                  />
                </SettingsCard>
              </SettingsSection>
            </>
          )}
          {tab === "lines" && (
            <>
              <LineWidthPicker theme={theme} values={values} onChange={(relationWidth) => update({ relationWidth })} />
              <ColorPicker title={t("settings.lineColor")} theme={theme}
                value={values.relationColor} onChange={(relationColor) => update({ relationColor })} />
              <Text style={{ fontSize: 13, lineHeight: 19, color: theme.colors.foregroundMuted }}>
                {t("settings.lineHint")}
              </Text>
              <SettingsCard>
                <SettingsSwitch
                  label={t("settings.relations")}
                  hint={t("settings.relationsHint")}
                  value={values.showRelations}
                  onValueChange={(showRelations) => update({ showRelations })}
                />
              </SettingsCard>
            </>
          )}
          {tab === "appearance" && (
            <>
              <SettingsSection title={t("settings.textAndSpacing")}>
                <SettingsCard>
                  <SettingsSelect
                    label={t("settings.textSize")}
                    hint={t("settings.textSizeHint")}
                    value={String(values.textSize)}
                    options={TEXT_SIZES.map((size) => ({
                      value: String(size),
                      label:
                        size === 12
                          ? t("settings.textSizeDefault", { size })
                          : t("settings.textSizeOption", { size }),
                    }))}
                    onValueChange={(value) => update({ textSize: Number(value) })}
                  />
                  <SettingsSelect
                    label={t("settings.density")}
                    hint={t("settings.densityHint")}
                    value={values.density}
                    options={DENSITIES.map((density) => ({
                      value: density,
                      label: t(`settings.densities.${density}`),
                    }))}
                    onValueChange={(density) => update({ density })}
                  />
                  <SettingsSelect
                    label={t("settings.groupSpacing")}
                    hint={t("settings.groupSpacingHint")}
                    value={values.groupSpacing}
                    options={GROUP_SPACINGS.map((spacing) => ({
                      value: spacing,
                      label: t(`settings.groupSpacings.${spacing}`),
                    }))}
                    onValueChange={(groupSpacing) => update({ groupSpacing })}
                  />
                  <SettingsSelect
                    label={t("settings.indent")}
                    hint={t("settings.indentHint")}
                    value={values.indent}
                    options={INDENTS.map((indent) => ({ value: indent, label: t(`settings.indents.${indent}`) }))}
                    onValueChange={(indent) => update({ indent })}
                  />
                </SettingsCard>
              </SettingsSection>
              <SettingsSection title={t("settings.elements")}>
                <SettingsCard>
                  <SettingsSwitch
                    label={t("settings.boldGroupNames")}
                    value={values.boldGroupNames}
                    onValueChange={(boldGroupNames) => update({ boldGroupNames })}
                  />
                  <SettingsSwitch
                    label={t("settings.projectIcons")}
                    value={values.showProjectIcons}
                    onValueChange={(showProjectIcons) => update({ showProjectIcons })}
                  />
                  <SettingsSwitch
                    label={t("settings.hostTags")}
                    hint={t("settings.hostTagsHint")}
                    value={values.showHostTags}
                    onValueChange={(showHostTags) => update({ showHostTags })}
                  />
                </SettingsCard>
              </SettingsSection>
            </>
          )}
          {tab === "workspaces" && (
            <>
              <SettingsSection title={t("settings.workspaceList")}>
                <SettingsCard>
                  <SettingsSelect
                    label={t("settings.workspaceSort")}
                    value={values.workspaceSort}
                    options={WORKSPACE_SORTS.map((sort) => ({ value: sort, label: t(`settings.workspaceSorts.${sort}`) }))}
                    onValueChange={(workspaceSort) => update({ workspaceSort })}
                  />
                  <SettingsSwitch
                    label={t("settings.pinnedSection")}
                    hint={t("settings.pinnedSectionHint")}
                    value={values.showPinned}
                    onValueChange={(showPinned) => update({ showPinned })}
                  />
                  <SettingsSwitch
                    label={t("settings.backgroundWorkspaces")}
                    hint={t("settings.backgroundWorkspacesHint")}
                    value={values.showBackground}
                    onValueChange={(showBackground) => update({ showBackground })}
                  />
                </SettingsCard>
              </SettingsSection>
              <SettingsSection title={t("settings.workspaceDetails")}>
                <SettingsCard>
                  <SettingsSelect
                    label={t("settings.workspaceTitle")}
                    hint={t("settings.workspaceTitleHint")}
                    value={values.workspaceTitle}
                    options={WORKSPACE_TITLES.map((title) => ({ value: title, label: t(`settings.workspaceTitles.${title}`) }))}
                    onValueChange={(workspaceTitle) => update({ workspaceTitle })}
                  />
                  <SettingsSwitch
                    label={t("settings.showBranch")}
                    hint={t("settings.showBranchHint")}
                    value={values.showBranch}
                    onValueChange={(showBranch) => update({ showBranch })}
                  />
                  <SettingsSwitch
                    label={t("display.pullRequests")}
                    value={values.showPullRequests}
                    onValueChange={(showPullRequests) => update({ showPullRequests })}
                  />
                  <SettingsSwitch
                    label={t("settings.showLabels")}
                    value={values.showLabels}
                    onValueChange={(showLabels) => update({ showLabels })}
                  />
                  <SettingsSelect
                    label={t("settings.rowTrailing")}
                    value={values.rowTrailing ?? (values.showDiffStats ? "diff" : "none")}
                    options={ROW_TRAILINGS.map((trailing) => ({ value: trailing, label: t(`settings.rowTrailings.${trailing}`) }))}
                    onValueChange={(rowTrailing) => update({ rowTrailing })}
                  />
                </SettingsCard>
              </SettingsSection>
            </>
          )}
        </View>
      </View>
      <SettingsSection title={t("settings.general")}>
        <SettingsCard>
          <SettingsSelect
            label={t("settings.language")}
            hint={t("settings.languageHint")}
            value={values.language}
            options={LANGUAGES.map((language) => ({
              value: language,
              label: language === "auto" ? t("settings.languageAuto") : LANGUAGE_NAMES[language],
            }))}
            onValueChange={(language) => update({ language })}
          />
          <SettingsAction
            label={t("settings.resetLabel")}
            actionLabel={t("settings.resetAction")}
            // Keep the chosen language; reset only covers the look.
            onPress={() => update({ ...DEFAULT_APPEARANCE, language: values.language })}
          />
        </SettingsCard>
      </SettingsSection>
    </View>
  );
}
