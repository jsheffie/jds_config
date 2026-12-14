"""Talk to the helper extension (chrome/claude-tab-groups-helper) from bin/ scripts.

AppleScript cannot see tab groups or a page's focus without "Allow JavaScript
from Apple Events", and Chrome refuses remote debugging on the normal user
data dir. So scripts hand a job to a tiny unpacked helper extension: serve the
job on a one-shot 127.0.0.1 server with a random token, open the helper's
run.html in the profile, and wait for the report the page posts back.

Callers run under `python3 -I`, so they put this directory on sys.path
themselves before importing.
"""

import http.server
import json
import os
import secrets
import subprocess
import sys
import threading

HELPER_ID = "fdlgpimaklflkjfedjkalgcdojliflhi"   # from the manifest "key"
HELPER_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "claude-tab-groups-helper")
CHROME_ROOT = os.path.expanduser("~/Library/Application Support/Google/Chrome")
BIN_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "bin")


def all_profiles():
    """Profiles as printed by `claude-chrome-browser json`."""
    out = subprocess.run([os.path.join(BIN_DIR, "claude-chrome-browser"), "json"],
                         check=True, capture_output=True, text=True).stdout
    return json.loads(out)


def label(p):
    return p["ext_name"] or p["name"] or p["dir"]


def find(profiles, q, prog):
    """The profile whose extension name, profile name or dir is q."""
    ql = q.lower()
    for key in ("ext_name", "name", "dir"):
        for p in profiles:
            if (p.get(key) or "").lower() == ql:
                return p
    names = ", ".join(label(p) for p in profiles)
    sys.exit(f"{prog}: no Chrome profile matches '{q}' (have: {names})")


def helper_loaded(p):
    for f in ("Secure Preferences", "Preferences"):
        try:
            with open(os.path.join(CHROME_ROOT, p["dir"], f)) as fh:
                prefs = json.load(fh)
        except Exception:
            continue
        s = prefs.get("extensions", {}).get("settings", {}).get(HELPER_ID)
        if s:
            return not s.get("disable_reasons")
    return False


def open_in_profile(p, url):
    subprocess.run(["open", "-g", "-na", "Google Chrome", "--args",
                    f"--profile-directory={p['dir']}", url], check=True)


def run_job(p, job, timeout=30):
    """Serve job to the helper page in profile p and return its report."""
    token = secrets.token_hex(16)
    body = json.dumps(job).encode()
    box, done = {}, threading.Event()

    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def reply(self, code, data=b"{}"):
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self):
            if self.headers.get("X-Token") != token:
                return self.reply(403)
            if self.path == "/job":
                return self.reply(200, body)
            self.reply(404)

        def do_POST(self):
            if self.headers.get("X-Token") != token or self.path != "/report":
                return self.reply(403)
            n = int(self.headers.get("Content-Length") or 0)
            box["report"] = json.loads(self.rfile.read(n) or b"{}")
            self.reply(200)
            done.set()

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        port = srv.server_address[1]
        open_in_profile(p, f"chrome-extension://{HELPER_ID}/run.html#port={port}&token={token}")
        if not done.wait(timeout):
            return {"error": f"no report from the helper within {timeout}s "
                             f"(is {label(p)} open and the helper enabled?)"}
        return box["report"]
    finally:
        srv.shutdown()
        srv.server_close()

