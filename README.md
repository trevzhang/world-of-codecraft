# World of Codecraft

A high-fantasy layout for [Herdr](https://herdr.dev). Your coding agents become heroes
in Valbrume, a village drawn in isometric pixel art, built around one big terminal.

This fork of [World of Codecraft](https://github.com/kevinpardo/world-of-codecraft)
adds **Focus Mode** beside the immersion switch. Click it in either mode to give
the terminal the full workspace height. The selected hero stays below the scrolling
districts list, with Prev and Next controls and no minimap. **Show Village** restores the village below
the terminal. Ctrl+Shift+J follows the same button in all three modes.

![World of Codecraft](preview.png)

- **Each terminal pane gets a hero.** The 24 Warcraft profiles include English names,
  Chinese hover text and static portraits. Right-click a quest and choose **Change Hero**.
  In a split tab, use the arrows to pick a pane. To target one pane directly,
  right-click its quest portrait, pane header portrait, Selected Unit panel or
  village worker. This keeps keyboard focus on your original pane. The picker
  stays pinned to the clicked pane even if that pane closes.
  A check marks its current hero and a
  dot marks a hero already in use. Automatic picks prefer unused profiles.
- **Workplaces follow the program.** Starting Codex in a shell keeps your chosen
  profile and appearance. Its village worker goes to the forge, while Claude Code goes to the tower.
  The 24 profiles use fixed generic sprites, including two original panda workers.
  Some share a sprite when the available artwork only approximates their role.
- **The village shows what each hero is doing.** A hero who needs you raises a flashing
  `!`. One hero per unread quest shows a golden `?`. Idle heroes sit around the campfire.
- **With the optional activity integration, heroes act out the work itself.** A hero
  reading code scouts at the forest edge under circling ravens. Editing code or running
  commands, it fights a creature (imp, wolf, goblin, boar, rust golem, spectre), one blow per successful edit; a
  task full of failures brings a troll boss. Tests are a training dummy, a commit gets a wax
  seal, a push sends a carrier pigeon, compaction is meditation, and every subagent is a
  wisp.
- **The village lives on its own.** Villagers walk the road, hens peck by the barn, a cat
  naps at the tavern, fish leap in the river, a stag comes out at dawn, and a guard with a
  lantern walks the night.
- **An immersive mode** (header button or ctrl-shift-i), in the same layout, swaps the village and the
  terminal: the village fills the window at the same resolution, on a map three times taller with a forest to the north and fields and
  groves to the south, and you drag it to look around.
- **Spaces are districts and tabs are quests,** on the left, with heraldic banners.
- **Days and nights** follow your clock, with lit windows, a glowing forge and smoking
  chimneys.
- **French or English,** picked from your system language.
- **An « Animations » switch** under the minimap turns everything to still images when you
  want to save CPU.
- **A warm terminal theme**: dark oak background, parchment text and a gold cursor. The text size is
  yours: the layout leaves it to Herdr's settings.

## Workspace tools

Click **Files**, **Changes** or **Inbox** in the top bar. Click again or use × to close.
Drag the divider to resize the panel. The last choice is saved per district.
The panel shares the terminal row in all three modes, leaving the village unchanged.
Narrow windows use icon buttons with tooltips.

- **Files** uses Herdr’s file browser and read-only previews for the focused pane.
- **Changes** uses Herdr’s Git panel. **Commit runs `git add -A` and commits all
  changes in that repository**, including unrelated files. It does not push.
- **Inbox** is a local macOS folder shared across districts. Click **Open Inbox Folder**
  and place files there, or save outputs into `$HERDR_APP_HOME/data/inbox/files`
  (default `~/.config/herdr-app/data/inbox/files`). Click a file to open it with
  macOS. Right-click to copy to Desktop without overwriting, or move to Trash.
  Hidden files, subdirectories and symbolic links are excluded. This layout
  needs no Traveler installation. If removing Traveler, keep the shared inbox folder.

The clock uses local time. English periods change at 00:00 (Deep Night), 05:00
(Daybreak), 08:00 (Morning), 12:00 (High Noon), 14:00 (Daylight), 18:00 (Twilight)
and 21:00 (Nightfall). The village lighting schedule is unchanged.

On Windows and Linux, when Herdr requests custom window controls, the top right
provides Minimize, Maximize/Restore and Close Window. macOS retains its native buttons.

## Organize quests

- **Prev** and **Next** follow the sidebar from top to bottom across districts
  and wrap at either end. Each visible quest counts once, including shells and
  split tabs. Dragging changes the order immediately. Hero status does not.

- Drag a quest up or down within its district. The gold line shows where it will
  land. Hold near the list edge to scroll, or release outside the rows to cancel.
  Reordering uses Herdr's tab order and keeps the current quest open.
- Right-click a district header or its status counts and choose **New Quest**
  to append a terminal to that district and switch to it. **+ Quest** does the same
  in the current district. Both use the target district’s selected tab directory when available.
- Right-click a district header or its status counts and choose **Rename**.
  Enter saves, Esc cancels, and saving an empty field restores Herdr’s automatic name.
- Right-click a quest row and choose **Close** to close the whole tab, including
  all its split terminals. Herdr asks before closing the last tab in a district.
  Right-clicking a portrait still opens only **Change Hero**.
- Right-click a quest and choose **Mark as Unread** or **Mark as Read**.
  **Mark as Unread** is disabled while any hero in the quest is working or blocked.
  A manual mark clears when work starts, a hero becomes blocked, or you open
  the quest. If it is already open, click its row again to clear the mark.
- The unread count includes each visible quest once, even if several heroes have
  finished. The board, top alert and village share that count. Blocked agents
  take priority in the top alert. Click the alert or a village worker to visit
  the quest and acknowledge its current reminders.
- The latest finished agent carries the question mark on split quests.
  A manual reminder leaves a resting hero at the fire. Unread shell quests
  can exceed the usual four guards. A tab without a terminal can still be
  opened from the alert, but has no worker on the map.
- Selected Unit shows identity, program and state, with Prev and Next below.
  Hover a village worker to see its bilingual identity, program and state.

## Install

To install this fork, run the following commands.

```sh
git clone https://github.com/trevzhang/world-of-codecraft
cd world-of-codecraft
tools/install.sh                  # copies the layout, theme and mod into ~/.config/herdr-app
herdr-app do layout.switch '{"name":"World-of-Codecraft"}'
```

Merge `mods/world-of-codecraft/KEYS.json` into the Herdr app’s `keys.json`.
When upgrading, replace the old `ctrl-shift-j` binding for `layout.toggle` on
`place` with `"world-of-codecraft.focus"` under `layout:World-of-Codecraft`.

- Ctrl+Shift+I enters Immersion from either other mode or returns to Workshop.
- Ctrl+Shift+J enters Focus Mode from either other mode or returns to Workshop.
- Ctrl+Shift+B toggles the left column.
- On macOS, `Cmd+[` and `Cmd+]` follow Prev and Next in this layout only.

Run `tools/install.sh`
again after a `git pull`. It installs real files, not symlinks: Herdr loads images and
reloads mods only from real files inside its home.

### Activity scenes (optional)

The scenes need each agent to say what it is doing. Two small integrations write that to
`~/.local/state/world-of-codecraft/<terminal>.json`:

```sh
tools/install.sh --integrations
```

- **OpenCode:** the plugin is linked into `~/.config/opencode/plugins/` and loads at the
  next start.
- **Claude Code:** the hook is linked to `~/.claude/hooks/wocc-activity.py`. Register it
  in `~/.claude/settings.json` for these events: `UserPromptSubmit`, `PreToolUse`,
  `PostToolUse`, `PostToolUseFailure`, `PreCompact`, `SubagentStart`, `SubagentStop`,
  `Stop`, `SessionStart`, `SessionEnd`. Each entry looks like this:

  ```json
  { "hooks": [{ "type": "command", "command": "python3 \"$HOME/.claude/hooks/wocc-activity.py\" 2>/dev/null || true", "timeout": 5 }] }
  ```

  The hook answers `{"async": true}` at once, so it never slows Claude down, and does
  nothing outside Herdr.

## Language

The interface is in French when your system language is French, and in English otherwise.
To force one, start Herdr with `WOCC_LANG=fr` or `WOCC_LANG=en`.

## What it reads and runs

- The activity files above, if the integrations are installed.
- The Claude quota files of the author's two-account setup, cduo
  (`~/.local/state/claude-duo/quota-{A,B}.json`), only if they exist. They add the gold
  and wood gauges, the treasury and the fair; otherwise those stay hidden.
- Once per start, `sh` to read your system language.

The mod makes no network calls.

## Credits

The static portraits in this fork are AI-generated illustrations. Profiles draw on
[Blizzard’s Warcraft hero biographies](https://heroesofthestorm.blizzard.com/en-us/heroes/).
Chinese labels and story roles are curated locally. The two additional panda workers are generated by
`tools/panda_workers.py`.

Original code and art by Kevin Pardo, MIT licensed. The heroes, creatures and villagers were made
with AI image generation, then cut, animated and graded by hand; the sources and the
scripts that rebuild the art are in `tools/`. The fonts are Cinzel, Alegreya Sans,
Jacquard 24 and Jersey 15, all under the SIL Open Font License.

World of Codecraft is an original work and a playful nod to the MMOs we grew up with.
It is not affiliated with or endorsed by any game publisher.
