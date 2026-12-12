# Project groups for Paseo

Group projects by what you’re working on, see which agents are running, and open a subagent’s work from the sidebar.

[View on Paseo](https://paseo.sh/plugins/topar12/project-groups) · [English](OVERVIEW.md) · [한국어](OVERVIEW.ko.md) · [简体中文](OVERVIEW.zh-CN.md) · [Español](OVERVIEW.es.md)

![Project groups in Paseo with a checkout task, two running subagents and a linked API workspace](assets/thumbnail.png)

## Get started

Requires **Paseo 0.16 or later** on both the app and the daemon, with plugins enabled.

1. Install **Project groups** from Paseo’s **Plugins** page, or run the command below.
2. Open **Settings → Sidebar** and set **View** to **Project groups**.
3. Click **New group**, name it, then drag a project onto it. On touchscreens, press and hold before dragging.

```sh
paseo plugin add topar12/project-groups
```

<details>
<summary>Still seeing the default sidebar?</summary>

Installing the plugin adds a view. Select it on the device you’re using. You can switch back to **Default view** at any time without losing your groups.

![Select Sidebar in Settings and choose Project groups from the View menu](assets/setup.png)

</details>

## Follow a task across projects

The screenshots use sample projects and conversations. In **Launch checkout v2**, two subagents check the mobile layout and payment flow in `orbit-web`. Follow the pink line to related work in `orbit-api` and `orbit-ios`.

![Example Paseo workspace with a release group, live agents and connections across three projects](assets/screenshot-sidebar.png)

| In the sidebar | What you can do |
| --- | --- |
| **By project** | Drag projects into groups, nest a project one level deep, and fold groups you’re not using. Folded rows still show the most urgent status. |
| **Count and arrow** | Expand the running subagents in that workspace. Click a name to open its work. When the last one finishes, the list disappears automatically. |
| **Colored line and fork count** | Trace work in other workspaces. Hover over a connected row to highlight the family. |
| **By relation** | Follow the parent and child agents in a tree, even when their projects belong to different groups. |

Both views show running subagents within a workspace, with their own model and reasoning effort when available. Finished tasks leave the sidebar without being archived. On the plugin’s host, this includes provider-managed workers such as Codex subagents. Opening their native panel requires Paseo 0.19 or later. Older clients open the parent conversation.

## Make the sidebar yours

Open **Display → Settings…** at the top of the sidebar. The preview responds as you change the running mark, line width, colors and layout.

| [Activity](assets/screenshot-settings.png) | [Lines](assets/screenshot-lines.png) |
| --- | --- |
| ![Pick a running cat, dog, rabbit, rocket or spinning circle](assets/screenshot-settings.png) | ![Preview the line color and three widths](assets/screenshot-lines.png) |
| [Drag and drop](assets/screenshot-drag.png) | [Colors and icons](assets/screenshot-colors.png) |
| ![Move a project to a new group](assets/screenshot-drag.png) | ![Choose a group color and search for icons](assets/screenshot-colors.png) |

[See the agent tree](assets/screenshot-relations.png) · [Choose what each row shows](assets/screenshot-display.png) · [Keyboard shortcuts and full guide](OVERVIEW.md)

## Data and updates

The host running the plugin saves group membership, order, nesting, colors and icons. Each device saves its own appearance and fold state. The plugin uses Paseo’s local daemon for project images, labels, read state, project actions and provider subagent status. When Paseo omits a Codex worker’s model or effort, the plugin checks those two fields in the local Codex state database for that running worker. It contacts no external service. [Data access and limits](OVERVIEW.md#data-and-limits)

**Update in place.** Removing the plugin deletes its saved groups and decorations.

```sh
paseo plugin update project-groups
```

## Development

From the repository root, install dependencies and run both checks.

```sh
npm ci
npm run typecheck
npm test
```

For a local checkout, install the folder once with `paseo plugin install "$PWD"`. After editing, run `paseo plugin reload project-groups`.

[MIT license](LICENSE)
