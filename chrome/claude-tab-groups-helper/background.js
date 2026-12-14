// Records when Claude last did something in a tab group.
//
// tab.lastAccessed only moves when a person activates a tab, so a group that
// Claude drives in the background looks idle. The Claude extension retitles
// its group on every turn (⌛ while working, ✅ when done) and its tabs
// navigate, so stamp those events. Keys: "g:<groupId>" and "t:<tabId>".
// storage.session is cleared on browser restart (when tab and group ids reset
// too) and when this extension reloads.

function stamp(key) {
  chrome.storage.session.set({ [key]: Date.now() });
}

chrome.tabGroups.onUpdated.addListener((group) => stamp(`g:${group.id}`));
chrome.tabGroups.onRemoved.addListener((group) => chrome.storage.session.remove(`g:${group.id}`));

chrome.tabs.onUpdated.addListener((tabId, change) => {
  if (change.url || change.status || change.title) stamp(`t:${tabId}`);
});
chrome.tabs.onRemoved.addListener((tabId) => chrome.storage.session.remove(`t:${tabId}`));
