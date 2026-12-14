// Opened by chrome/helper_client.py (for bin/claude-tab-groups) as
//   chrome-extension://<id>/run.html#port=<port>&token=<token>
// It fetches the job from the script's one-shot server on 127.0.0.1, lists
// (and with job.apply, closes) the Claude tab groups in this profile, posts
// the report back and closes its own tab.

const STATUS_PREFIX = /^(⌛|🔔|✅)/u;
// Titles the Claude extension gives its groups: "Claude" (side panel and
// Claude Code sessions) and "Claude (MCP)" (older MCP groups).
const CLAUDE_TITLES = new Set(["Claude", "Claude (MCP)"]);
const WORKING = "⌛";

const params = new URLSearchParams(location.hash.slice(1));
const base = `http://127.0.0.1:${Number(params.get("port"))}`;
const headers = { "X-Token": params.get("token") || "" };

async function plan(job) {
  const now = Date.now();
  const stamps = await chrome.storage.session.get(null);   // from background.js
  const out = [];
  for (const g of await chrome.tabGroups.query({})) {
    const title = g.title || "";
    const status = title.match(STATUS_PREFIX)?.[0] || "";
    const name = title.slice(status.length).trim();
    if (!CLAUDE_TITLES.has(name)) continue;
    const tabs = await chrome.tabs.query({ groupId: g.id });
    // Last use by a person (lastAccessed) or by Claude (stamps).
    const lastUsed = Math.max(
      0,
      stamps[`g:${g.id}`] || 0,
      ...tabs.map((t) => Math.max(t.lastAccessed || 0, stamps[`t:${t.id}`] || 0)),
    );
    const idleMinutes = lastUsed ? Math.floor((now - lastUsed) / 60000) : null;
    let action = "close";
    if (status === WORKING) action = "keep:working";
    else if (idleMinutes !== null && idleMinutes < job.idleMinutes) action = "keep:recent";
    out.push({
      groupId: g.id, windowId: g.windowId, title, color: g.color, idleMinutes, action,
      tabIds: tabs.map((t) => t.id),
      urls: tabs.map((t) => t.url || t.pendingUrl || ""),
    });
  }
  return out;
}

async function closeGroup(g) {
  // Ungroup first: closing a group's tabs can leave it behind as a saved
  // tab group.
  await chrome.tabs.ungroup(g.tabIds);
  await chrome.tabs.remove(g.tabIds);
}

async function tabGroups(job) {
  const groups = await plan(job);
  if (!job.apply) return groups;
  for (const g of groups) {
    if (g.action !== "close") continue;
    try {
      await closeGroup(g);
      g.action = "closed";
    } catch (e) {
      g.action = "error";
      g.error = String(e && e.message ? e.message : e);
    }
  }
  return groups;
}

async function main() {
  // `claude-tab-groups setup` opens run.html#reload to pick up repo changes.
  if (params.has("reload")) {
    chrome.runtime.reload();
    return;
  }
  const report = { error: null };
  try {
    const res = await fetch(`${base}/job`, { headers });
    if (!res.ok) throw new Error(`job fetch failed: HTTP ${res.status}`);
    const job = await res.json();
    report.groups = await tabGroups(job);
  } catch (e) {
    report.error = String(e && e.message ? e.message : e);
  }
  try {
    await fetch(`${base}/report`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify(report),
    });
  } catch (e) {
    document.getElementById("status").textContent = `claude-tab-groups: could not report back: ${e}`;
    return;
  }
  const me = await chrome.tabs.getCurrent();
  if (me) await chrome.tabs.remove(me.id);
}

main();
