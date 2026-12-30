# Chrome helpers.
#
# install: the helper extensions load unpacked from this repo, so there is
# nothing to copy; it opens chrome://extensions where one is missing and
# reloads the ones already loaded.
#
# high-contrast-theme is loaded by hand, once per profile: see its README.md.
#
# saved-groups / delete-saved-groups: list or delete the closed "Claude" saved
# tab groups that pile up in the bookmarks bar (no extension API reaches them;
# see ../bin/chrome-delete-saved-tab-groups --help). WINDOW is a substring of
# the target Chrome window's title, e.g. make delete-saved-groups WINDOW=Jeff

WINDOW ?= huvrdata.com

.PHONY: install fetch saved-groups delete-saved-groups

install:
	../bin/claude-tab-groups setup

fetch:
	@echo "chrome: nothing to fetch (extensions load straight from this repo)"

saved-groups:
	../bin/chrome-delete-saved-tab-groups --window '$(WINDOW)'

delete-saved-groups:
	../bin/chrome-delete-saved-tab-groups --window '$(WINDOW)' --yes
