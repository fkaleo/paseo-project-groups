import type { PluginClientContext, PluginSidebarViewProps } from "@getpaseo/plugin/client";
import { ViewActionsContext, type ViewActions } from "./client/look";
import { messages } from "./client/messages";
import { AppearanceSettings } from "./client/settings-screen";
import { GroupsView } from "./client/view";

const APPEARANCE_SETTINGS_ID = "appearance";

// workspaceLayout was added in Paseo 0.19. Keep the existing 0.16 fallback.
type SidebarClient = PluginClientContext & {
  workspaceLayout?(id: string): {
    get?(): {
      focusedTabId: string | null;
      tabs: readonly { id: string; panelId: string; params: { parentAgentId?: unknown } }[];
    };
    open(target: { panelId: "paseo/subagent"; params: { parentAgentId: string; subagentId: string } }): void;
  };
};

export default function contribute(client: SidebarClient) {
  const actions: ViewActions = {
    openAppearanceSettings: () => client.openSettings(APPEARANCE_SETTINGS_ID),
  };

  const layout = client.workspaceLayout?.bind(client);
  if (layout) {
    actions.focusedSubagentParent = (workspaceId) => {
      try {
        const state = layout(workspaceId).get?.();
        if (!state?.focusedTabId) return;
        const tab = state.tabs.find((item) => item.id === state.focusedTabId);
        if (tab?.panelId === "paseo/subagent" && typeof tab.params.parentAgentId === "string") {
          return tab.params.parentAgentId;
        }
      } catch {
        // Another host's workspace may be unavailable to this installation.
        return;
      }
    };
    actions.openSubagent = (workspaceId, parentAgentId, subagentId) => {
      layout(workspaceId).open({ panelId: "paseo/subagent", params: { parentAgentId, subagentId } });
    };
  }

  // The sidebar view props carry no client context, so actions arrive through React context.
  function SidebarView(props: PluginSidebarViewProps) {
    return (
      <ViewActionsContext.Provider value={actions}>
        <GroupsView {...props} />
      </ViewActionsContext.Provider>
    );
  }

  const cleanups = [
    client.addSettingsScreen({
      id: APPEARANCE_SETTINGS_ID,
      title: messages.message("plugin.settingsTitle"),
      icon: "SlidersHorizontal",
      Component: AppearanceSettings,
    }),
    client.addSidebarView({
      id: "project-groups",
      title: messages.message("plugin.viewTitle"),
      description: messages.message("plugin.viewDescription"),
      Component: SidebarView,
    }),
  ];
  return async () => {
    for (const cleanup of cleanups) await cleanup();
  };
}
