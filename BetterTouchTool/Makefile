BTT_URL  := http://127.0.0.1:63362
SECRET   := bttweb
DEST     := $(dir $(abspath $(lastword $(MAKEFILE_LIST))))

PRESET   ?= Default

.PHONY: pull push activate help

## pull: copy current BTT config into this repo (canonical source)
pull:
	curl -sf "$(BTT_URL)/get_triggers/?sharedSecret=$(SECRET)" -o "$(DEST)triggers.json"
	curl -sf "$(BTT_URL)/get_preset_details/?sharedSecret=$(SECRET)" -o "$(DEST)presets.json"
	osascript -e 'tell application "BetterTouchTool" to export_preset "Default" outputPath "$(DEST)Default.bttpreset" compress false includeSettings true'
	osascript -e 'tell application "BetterTouchTool" to export_preset "LG 16x9" outputPath "$(DEST)LG-16x9.bttpreset" compress false includeSettings false'
	cp ~/Library/Application\ Support/BetterTouchTool/btt_user_variables.plist "$(DEST)btt_user_variables.plist"
	cp ~/Library/Preferences/com.hegenberg.BetterTouchTool.plist "$(DEST)com.hegenberg.BetterTouchTool.plist"
	@echo "✓ BTT config pulled"

## push: import a .bttpreset back into BTT (BTT asks for confirmation)
push:
	@echo "To restore: open BTT → File → Import Preset, or use:"
	@echo "  osascript -e 'tell application \"BetterTouchTool\" to import_preset \"$(DEST)Default.bttpreset\"'"

## activate: make PRESET the only active preset, e.g. make activate PRESET="LG 16x9"
activate:
	@uuid=$$(curl -sf "$(BTT_URL)/get_preset_details/?sharedSecret=$(SECRET)" | \
	  python3 -c 'import json,sys; print(next(p["uuid"] for p in json.load(sys.stdin) if p["name"]==sys.argv[1]))' "$(PRESET)") && \
	curl -sfG "$(BTT_URL)/trigger_action/" --data-urlencode "sharedSecret=$(SECRET)" \
	  --data-urlencode "json={\"BTTPredefinedActionType\":139,\"BTTPresetSwitchConfig\":\"{\\\"$$uuid\\\":2}\"}" && \
	curl -sf "$(BTT_URL)/get_preset_details/?sharedSecret=$(SECRET)" | \
	  python3 -c 'import json,sys; [print(p["name"], "active" if p["activated"] else "off") for p in json.load(sys.stdin)]'

## help: show this message
help:
	@grep -E '^## ' Makefile | sed 's/## //'
