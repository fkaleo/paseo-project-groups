Project groups adds a sidebar view that lets you organize projects and follow running subagents. A group can hold projects from different hosts. You can fold it and still see when an agent needs input.

## Follow a task

In **By project**, the number beside a workspace’s arrow tells you how many subagents are running inside it. Expand the list and select a name to open that agent’s work. When the last one finishes, the arrow and count disappear. The plugin leaves the conversations intact.

A colored line means the parent and child agents work in **different workspaces**. The fork icon shows the number of children in other workspaces. Hover over a connected row or select it to highlight the family.

Switch to **By relation** to see the chain of agents that started each task. For example, a checkout agent can send a layout check to one agent and payment tests to another. The tree shows both under the checkout agent, even across projects. Switch back to **By project** to see your groups.

## Turn on the view

Use Paseo 0.16 or later on both the app and the daemon. Enable plugins on the host. The plugin needs no extra account, token or external tool.

1. Open **Settings → Sidebar**.
2. Set **View** to **Project groups**.
3. Choose **New group**, enter a name and drag a project onto the group.

The second screenshot shows where to select the view. Switching back to **Default view** keeps your groups.

## Organize projects

- Drop a project on a group heading to put it last, or between projects at the insertion line. Drag a heading to reorder the whole group. On a phone or tablet, press and hold before dragging.
- New projects start in **Ungrouped**. Deleting a group returns its projects there. Workspaces stay with their projects and cannot be dragged separately.
- Use **⋯ → Put under project** to nest a project under another in the same group. One level is supported. **Back to top level** undoes the nesting. Removing the parent promotes its sub-projects.
- Pin a workspace to keep it at the top. Its **⋯** menu also lets you rename it, change labels, mark it read or unread, copy a path or branch, and archive it.
- On desktop and web, hovering a workspace row shows an Archive button beside **⋯**. In **By relation**, the same button on an agent row archives only that agent. A worktree, or anything still running, asks first; the rest is archived at once. Phones keep the **⋯** menu.
- Fold a group or project to hide its rows. The icon prioritizes input requests, then failures, running tasks and results ready for review. A shaded row tells you where the open workspace is.
- With multiple hosts, **Ungrouped** is split by host. Moving a project never changes its host. Projects on a disconnected host return to their previous positions when it reconnects.

## Customize the sidebar

Use the palette on a group or project to pick one of 11 colors, search Lucide icons or enter an emoji. Use **Set color** in a workspace’s menu to change its text color.

Open **Display → Settings…** in the sidebar toolbar to preview changes.

- **Activity** — Choose a spinning circle, running cat or dog, hopping rabbit or launching rocket. Pick its color and where status appears.
- **Lines** — Choose 1, 2 or 3 pixels and a color for both views. The default is 2 pixels with automatic colors. **Lines between workspaces** controls the colored links and counts in By project. Local branches stay visible.
- **Appearance** — Adjust text size, row height, spacing and indentation. Choose whether to show project icons, bold group names and host tags.
- **Workspaces** — Sort by name, creation time or last prompt. Show a title or branch name, with optional labels below. Use the right side for changed lines or last activity. Choose whether to show background workspaces and a separate Pinned section.

The plugin follows the app language or uses your choice of English, Korean, Simplified Chinese or Spanish.

## Keyboard shortcuts

With a sidebar row focused on desktop or web, use ↑ and ↓ to move between rows. Use ← and → to fold and unfold. Press **P** for the parent agent, **[** for the previous sibling or **]** for the next. From a root agent, **]** selects the first child and **[** the last.

## Data and limits

- The host providing this view saves groups, order, nesting, colors and icons. Each device saves its own appearance and collapsed rows. Removing the plugin deletes its group and decoration settings. Update it in place to keep them.
- The plugin reads project, workspace and agent information from Paseo. It uses the local daemon for project images, label colors, read state, project actions and provider subagent information. It sends no prompts or tool results to providers and contacts no external service.
- Only the host running the plugin supplies its provider-managed workers, such as Codex subagents. The sidebar uses their IDs, titles, parent links and status. On Paseo 0.19 or later, selecting a worker opens its native panel or focuses the existing one. Older clients open the parent conversation.
- The sidebar shows each subagent’s model and reasoning effort when available. If Paseo omits those fields for a running Codex worker, the plugin looks up its thread ID in the local Codex database (`$CODEX_HOME/state_5.sqlite`, normally `~/.codex/state_5.sqlite`). It reads only the model and effort, without reading conversation text or writing to the database. Missing values stay blank.
- Project renaming and removal apply only to the host running the plugin. Renaming changes the name throughout Paseo. Project settings are available on desktop and web.
- **Check uncommitted changes before removing a project.** Paseo archives its workspaces and may delete worktrees it created. The original project folder stays on disk.
