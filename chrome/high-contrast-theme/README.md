# High Contrast Active Tab

A Chrome theme that makes the selected tab obvious: muted gold on a
near-black tab strip. The toolbar and bookmarks bar stay dark gray.

## Load it (once per Chrome profile)

1. Open `chrome://extensions` in the profile that should get the theme.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and select this folder
   (`~/workspace/jds_config/chrome/high-contrast-theme`).

Chrome loads it from this path, so do not move or delete the folder.

## Change it

For the active tab color, edit `TAB` in `make-toolbar-image` and run it. The other
colors are in `manifest.json`. Then do Load unpacked again.

The tab color comes from an image because Chrome uses the one `toolbar` color for
the active tab, the toolbar and the bookmarks bar. The image is gold for the top
56px (the tab) and gray below. If a Chrome update changes the tab height, a gold
line or a gap shows up under the tab: adjust `TAB_BOTTOM`.

## Remove it

`chrome://settings/appearance` -> Theme -> Reset to default.
