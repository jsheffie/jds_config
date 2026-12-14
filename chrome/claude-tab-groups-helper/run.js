// Opened by chrome/helper_client.py (for bin/claude-tab-groups and
// bin/secure-input) as
//   chrome-extension://<id>/run.html#port=<port>&token=<token>
// It fetches the job from the script's one-shot server on 127.0.0.1, runs it,
// posts the report back and closes its own tab. Jobs:
//   tab-groups    list (and with job.apply, close) the Claude tab groups
//   secure-input  find the active tabs whose focused element is a password
//                 field: Chrome holds macOS Secure Keyboard Entry while any
//                 window's active tab has one, even in the background. With
//                 job.fix, blur those fields, which makes Chrome let go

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

// These run in the page's frames. Chrome turns on secure input when the
// focused element is an <input type=password>, so follow focus into shadow
// roots too. Injected functions cannot share helpers, hence the repeat.
function focusState() {
  let e = document.activeElement;
  while (e && e.shadowRoot && e.shadowRoot.activeElement) e = e.shadowRoot.activeElement;
  return {
    password: e instanceof HTMLInputElement && e.type === "password",
    inFrame: e instanceof HTMLIFrameElement || e instanceof HTMLFrameElement,
  };
}

function blurPassword() {
  let e = document.activeElement;
  while (e && e.shadowRoot && e.shadowRoot.activeElement) e = e.shadowRoot.activeElement;
  if (!(e instanceof HTMLInputElement && e.type === "password")) return false;
  e.blur();
  return true;
}

async function secureInput(job) {
  const me = await chrome.tabs.getCurrent();
  const tabs = [];
  for (const t of await chrome.tabs.query({ active: true })) {
    if (me && t.windowId === me.windowId) continue;
    const row = { windowId: t.windowId, title: t.title || "", url: t.url || t.pendingUrl || "",
                  password: false, fixed: false, error: null };
    try {
      const frames = await chrome.scripting.executeScript({
        target: { tabId: t.id, allFrames: true }, func: focusState,
      });
      const top = frames.find((f) => f.frameId === 0)?.result;
      // A subframe only counts when the top frame's focus is in a frame.
      row.password = Boolean(top?.password ||
        (top?.inFrame && frames.some((f) => f.frameId !== 0 && f.result?.password)));
      if (row.password && job.fix) {
        const frameIds = frames.filter((f) => f.result?.password).map((f) => f.frameId);
        const blurred = await chrome.scripting.executeScript({
          target: { tabId: t.id, frameIds }, func: blurPassword,
        });
        row.fixed = blurred.some((f) => f.result);
      }
    } catch (e) {
      // chrome:// pages, the Web Store and the like cannot be scripted.
      row.error = String(e && e.message ? e.message : e);
    }
    tabs.push(row);
  }
  return tabs;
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
    if (job.kind === "secure-input") report.tabs = await secureInput(job);
    else report.groups = await tabGroups(job);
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
    document.getElementById("status").textContent = `jds_config Chrome helper: could not report back: ${e}`;
    return;
  }
  const me = await chrome.tabs.getCurrent();
  if (me) await chrome.tabs.remove(me.id);
}

main();
