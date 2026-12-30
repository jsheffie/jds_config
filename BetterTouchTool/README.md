# BetterTouchTool Configuration

Canonical source for the BTT configuration on this machine. Use `make pull` to snapshot the current live state into this repo.

## Files

| File | Description |
|------|-------------|
| `triggers.json` | Triggers and actions of the active preset(s) (BTT web API) |
| `presets.json` | Preset list and activation state (`2` = master, `1` = also on, `0` = off) |
| `Default.bttpreset` | Export of the `Default` preset, including general settings |
| `LG-16x9.bttpreset` | Export of the `LG 16x9` preset (fixed-pixel fallback) |
| `btt_user_variables.plist` | BTT user-defined variables |
| `com.hegenberg.BetterTouchTool.plist` | Full app preferences |
| `Makefile` | `make pull` refreshes everything; `make activate PRESET=...` switches presets |

## Presets

| Preset | State | Geometry |
|--------|-------|----------|
| `Default` | active (master) | Percentages of the monitor's usable area, so it fits any display (BenQ RD280U 1920x1280, LG 3440x1440, laptop) |
| `LG 16x9` | off | Fixed pixels for the LG 3440x1440 ultrawide (21:9) with a 24px SketchyBar inset. Kept as a fallback |

The two presets bind the same shortcuts, so only one may be active at a time:

```sh
make activate PRESET="LG 16x9"   # back to the old fixed LG geometry
make activate                    # Default again
```

`activate` runs BTT action 139 with `{"<preset uuid>": 2}`, which makes that preset the master and turns every other preset off.

## Keyboard Shortcuts

All shortcuts are global. Snap actions are "Move or Resize Window to Custom Position and Size" (action 251, config version 3) with `BTTUseVisibleFrame`, so windows stay below the macOS menu bar and on the monitor they are on. There are no gaps between windows.

| Shortcut | Anchor | Size (of usable area) |
|----------|--------|-----------------------|
| Ctrl+Opt+Fn + ← | top-left | 50% x 100% |
| Ctrl+Opt+Fn + → | top-right | 50% x 100% |
| Cmd+Ctrl+Fn + → | top-right | 50% x (100% - 41px) |
| Ctrl+Opt+Fn + ↑ | top-left | 100% x 50% |
| Ctrl+Opt+Fn + ↓ | bottom-left | 100% x 50% |
| Ctrl+Opt + U | top-left | 50% x 50% |
| Ctrl+Opt + I | top-right | 50% x 50% |
| Ctrl+Opt + J | bottom-left | 50% x 50% |
| Ctrl+Opt + K | bottom-right | 50% x 50% |
| Ctrl+Opt + Return | centered | 100% x 100% |
| Ctrl+Opt + S | - | shrink height by 38px |
| Ctrl+Opt + R | - | fixed `{{0, -1}, {1919, 1052}}` (screen-recording size) |

## Editing via the web API

The full action/trigger reference ships inside the app:
`/Applications/BetterTouchTool.app/Contents/Resources/action-definitions.mdx` and `trigger-definitions.mdx`.

Gotchas found while scripting it:

- URL-encode spaces as `%20`, not `+` (Python: `urlencode(..., quote_via=quote)`), or BTT rejects the JSON.
- To try a move/resize config without saving it, send it to `trigger_action` as `{"BTTPredefinedActionType":251,"BTTActionMoveResizeConfig":"<json string>"}`. To test a saved shortcut, use `execute_assigned_actions_for_trigger` with the trigger's UUID.
- Window actions animate: wait ~1.5s before reading a window's frame back (System Events `position`/`size`), and ~1s after `add_new_trigger` before running the new trigger.
- To change an existing action, `update_trigger` the action's own UUID (actions are entries with `BTTIsPureAction` and `BTTTriggerParentUUID`), not the parent trigger.
- `import_preset` shows a confirmation dialog in BTT and the web server blocks until it is answered. A newly imported preset is active, so turn it off with `make activate`.

## Updating

BTT must be running with the web server enabled (Advanced → Webserver, port 63362, shared secret `bttweb`).

```sh
make pull
```

## Restoring

To restore the config on a new machine:

1. Install BetterTouchTool
2. Enable the web server (Advanced → Webserver, port `63362`, shared secret `bttweb`)
3. Import `Default.bttpreset` (and optionally `LG-16x9.bttpreset`) via BTT → File → Import Preset, then `make activate`
4. Copy plists back if needed:
   ```sh
   cp btt_user_variables.plist ~/Library/Application\ Support/BetterTouchTool/
   cp com.hegenberg.BetterTouchTool.plist ~/Library/Preferences/
   ```
