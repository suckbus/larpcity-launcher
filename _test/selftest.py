"""Backend self-test for LarpCity Launcher (no GUI).

Covers: path validation, launch chain + LARP_* environment, auto zip-logs,
logs, backups, mods, tools, portable/custom/legacy cache resolution, and the
GitHub runtime auto-download (with proxy prefix + SHA-256 verification) against
a local fake release server.
"""
import hashlib
import http.server
import io
import json
import os
import shutil
import sys
import threading
import time
import urllib.parse
import zipfile
from pathlib import Path

BASE = Path(__file__).resolve().parent
ROOT = BASE / "Larp"
GAME = BASE / "Game"
CFG = BASE / "selftest-config.json"
CACHE_TMP = BASE / "_cachetmp"
DL_TARGET = BASE / "LarpDownloaded"

sys.path.insert(0, str(BASE.parent))
os.environ["LARPCITY_CACHE_DIR"] = str(CACHE_TMP)

# ---------------------------------------------------------------------------
# Fake GitHub release server (started before importing app)
# ---------------------------------------------------------------------------
ZIP_NAME = "larp-v9.9.9-windows-FULL.zip"
_buf = io.BytesIO()
with zipfile.ZipFile(_buf, "w") as _zf:
    _zf.writestr("Larp/bin/larp.exe", "MZ fake larp downloaded from the test release")
    _zf.writestr("Larp/bin/shader-replace/vs_replace.hlsl", "// replacement shader")
    _zf.writestr("Larp/bin/dlss/nvngx_dlss.dll", "dlss")
    _zf.writestr("Larp/bin/fsr/amd_fidelityfx.dll", "fsr")
    _zf.writestr("Larp/bin/D3D12/D3D12Core.dll", "d3d12")
    _zf.writestr("Larp/series-s.cmd", "@echo off")
    _zf.writestr("Larp/README.txt", "FULL package test archive")
ZIP_BYTES = _buf.getvalue()
ZIP_SHA = hashlib.sha256(ZIP_BYTES).hexdigest()
hits = {"api": 0, "zip": 0, "sums": 0, "mirror": 0}
BASE_URL = {}


class _ReleaseHandler(http.server.BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

    def _send(self, code, body, ctype="application/octet-stream"):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _serve_file(self, path):
        if path == "/download/" + ZIP_NAME:
            hits["zip"] += 1
            self._send(200, ZIP_BYTES)
        elif path == "/download/SHA256SUMS.txt":
            hits["sums"] += 1
            self._send(200, f"{ZIP_SHA}  {ZIP_NAME}\n".encode(), "text/plain")
        else:
            self._send(404, b"not found", "text/plain")

    def do_GET(self):
        base = BASE_URL["base"]
        path = self.path
        if path.startswith("/api/v1/repos/larpcity/larp/releases"):
            hits["api"] += 1
            releases = [
                {"tag_name": "v9.9.9-rc.1", "prerelease": True, "draft": False, "assets": [
                    {"name": "larp-v9.9.9-rc.1-windows-FULL.zip", "size": 10,
                     "browser_download_url": base + "/download/rc.zip"},
                ]},
                {"tag_name": "v9.9.9", "prerelease": False, "draft": False, "assets": [
                    {"name": "larp-v9.9.9-amd-windows-amd-FULL.zip", "size": 10,
                     "browser_download_url": base + "/download/amd.zip"},
                    {"name": "larp-v9.9.9-arc-windows-arc-FULL.zip", "size": 10,
                     "browser_download_url": base + "/download/arc.zip"},
                    {"name": "larp-v9.9.9-windows-UPDATE.zip", "size": 10,
                     "browser_download_url": base + "/download/update.zip"},
                    {"name": ZIP_NAME, "size": len(ZIP_BYTES),
                     "browser_download_url": base + "/download/" + ZIP_NAME},
                    {"name": "SHA256SUMS.txt", "size": 100,
                     "browser_download_url": base + "/download/SHA256SUMS.txt"},
                ]},
            ]
            self._send(200, json.dumps(releases).encode(), "application/json")
        elif path.startswith("/mirror/"):
            hits["mirror"] += 1
            target = path[len("/mirror/"):]
            if target.startswith("http://") or target.startswith("https://"):
                self._serve_file(urllib.parse.urlparse(target).path)
            else:
                self._serve_file("/" + target.lstrip("/"))
        else:
            self._serve_file(path)


_srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), _ReleaseHandler)
_port = _srv.server_address[1]
BASE_URL["base"] = f"http://127.0.0.1:{_port}"
threading.Thread(target=_srv.serve_forever, daemon=True).start()
os.environ["LARPCITY_GITHUB_API"] = BASE_URL["base"] + "/api"
os.environ["LARPCITY_GITHUB_WEB"] = BASE_URL["base"]
os.environ["LARPCITY_LARP_ORIGIN"] = BASE_URL["base"]

import app  # noqa: E402

app.CONFIG_PATH = CFG
if CFG.exists():
    CFG.unlink()
for junk in (CACHE_TMP, DL_TARGET):
    if junk.exists():
        shutil.rmtree(junk, ignore_errors=True)

(GAME).mkdir(parents=True, exist_ok=True)
(GAME / "game_scarlett_master.exe").write_bytes(b"MZ-fake-game")
for sub in ("bin/shader-replace", "bin/dlss", "bin/fsr", "bin/D3D12", "mods", "logs"):
    (ROOT / sub).mkdir(parents=True, exist_ok=True)
(ROOT / "controls.ini").write_text("; test controls\n", encoding="utf-8")
for old in (ROOT / "logs").glob("*"):
    if old.is_file():
        old.unlink()
if (ROOT / "backups").exists():
    for old in (ROOT / "backups").glob("*"):
        if old.is_file():
            old.unlink()
if (ROOT / "data").exists():
    shutil.rmtree(ROOT / "data", ignore_errors=True)

results = []


def check(name, cond, detail=""):
    results.append((name, bool(cond)))
    print(("PASS  " if cond else "FAIL  ") + name + ((" :: " + str(detail)[:300]) if (detail and not cond) else ""))


# ===========================================================================
# 1. Cache directory resolution (portable default / custom / legacy fallback)
# ===========================================================================
work = BASE / "_cachetest"
if work.exists():
    shutil.rmtree(work, ignore_errors=True)
work.mkdir(parents=True)
exe_like = work / "portable" / "Larp"
exe_like.mkdir(parents=True)
legacy_dir = work / "legacy" / "LarpCityLauncher" / "WebView2"
_saved_env = os.environ.pop("LARPCITY_CACHE_DIR", None)
try:
    c_portable = app.resolve_cache_dirs({}, base_exe_dir=exe_like, legacy=legacy_dir)
    check("cache default = <exe dir>/LarpCityLauncher-data (portable)",
          c_portable["source"] == "portable" and Path(c_portable["webview"]) == exe_like / "LarpCityLauncher-data" / "WebView2", c_portable)

    custom_dir = work / "mycache"
    c_custom = app.resolve_cache_dirs({"cacheDir": str(custom_dir)}, base_exe_dir=exe_like, legacy=legacy_dir)
    check("cache custom path wins over portable",
          c_custom["source"] == "custom" and Path(c_custom["webview"]) == custom_dir / "WebView2" and (custom_dir / "downloads").is_dir(), c_custom)

    os.environ["LARPCITY_CACHE_DIR"] = str(work / "envcache")
    c_env = app.resolve_cache_dirs({"cacheDir": str(custom_dir)}, base_exe_dir=exe_like, legacy=legacy_dir)
    os.environ.pop("LARPCITY_CACHE_DIR", None)
    check("cache env override wins over custom", c_env["source"] == "env" and Path(c_env["webview"]) == work / "envcache" / "WebView2", c_env)

    # exe dir not writable (parent is a regular file) -> legacy AppData path reused
    blocker = work / "blocker"
    blocker.write_text("x", encoding="utf-8")
    c_legacy = app.resolve_cache_dirs({}, base_exe_dir=blocker, legacy=legacy_dir)
    check("cache falls back to legacy AppData path when exe dir is read-only",
          c_legacy["source"] == "legacy" and Path(c_legacy["webview"]) == legacy_dir, c_legacy)

    # invalid custom path -> falls back to portable without crashing
    file_as_dir = work / "notadir"
    file_as_dir.write_text("x", encoding="utf-8")
    c_bad = app.resolve_cache_dirs({"cacheDir": str(file_as_dir)}, base_exe_dir=exe_like, legacy=legacy_dir)
    check("invalid custom cache path falls back to portable", c_bad["source"] == "portable", c_bad)
finally:
    os.environ["LARPCITY_CACHE_DIR"] = _saved_env if _saved_env is not None else str(CACHE_TMP)

api = app.Api()
api.cfg["larpRoot"] = ""
api.cfg["gameDir"] = ""
check("Api startup cache uses env override",
      api.cache_startup["source"] == "env" and Path(api.cache_startup["data_root"]) == CACHE_TMP, api.cache_startup)

r_bad = api.set_path("cache", str(work / "blocker" / "sub"))
check("set_path(cache) rejects unwritable folder", r_bad["ok"] is False and r_bad["error"] == "cache-invalid", r_bad)
r_cache = api.set_path("cache", str(work / "api-custom"))
_saved2 = os.environ.pop("LARPCITY_CACHE_DIR", None)
_saved_override = api.cache_startup.get("envOverride", "")
api.cache_startup["envOverride"] = ""
ci_pending = api.cache_info()
api.cache_startup["envOverride"] = _saved_override
os.environ["LARPCITY_CACHE_DIR"] = _saved2 if _saved2 is not None else str(CACHE_TMP)
check("set_path(cache) accepted and flags restart (without env override)",
      r_cache["ok"] is True and Path(r_cache["config"]["cacheDir"]) == work / "api-custom"
      and ci_pending["pendingRestart"] is True and ci_pending["desiredSource"] == "custom"
      and Path(ci_pending["desired"]) == work / "api-custom" / "WebView2", (r_cache.get("cache"), ci_pending))
r_clear = api.clear_path("cache")
check("clear_path(cache) restores default (no pending under env override)",
      r_clear["ok"] is True and r_clear["config"]["cacheDir"] == "" and r_clear["cache"]["pendingRestart"] is False, r_clear.get("cache"))

# ===========================================================================
# 2. Path validation
# ===========================================================================
bad = api.set_path("larp", str(BASE))
check("reject invalid larp dir", bad["ok"] is False and bad["error"] == "larp-invalid")
ok = api.set_path("larp", str(ROOT))
check("accept valid larp dir", ok["ok"] is True and ok["checks"]["larpExe"], ok)
bad = api.set_path("game", str(ROOT))
check("reject invalid game dir", bad["ok"] is False and bad["error"] == "game-invalid")
okg = api.set_path("game", str(GAME))
check("accept valid game dir", okg["ok"] is True and okg["ready"] is True, okg)
check("game-dir.txt written as UTF-8 (no BOM)", (ROOT / "game-dir.txt").read_bytes() == (str(GAME) + "\r\n").encode("utf-8"))
api2 = app.Api()
check("bootstrap reads game-dir.txt", Path(api2.cfg["gameDir"]) == GAME, api2.cfg["gameDir"])

# ===========================================================================
# 3. Launch: Series X + PlayStation + skip intro + extra args + safe mode
# ===========================================================================
api.cfg.update({"profile": "series-x", "inputMode": "ps", "skipIntro": True, "safeMode": True, "autoZipLogs": True, "extraArgs": "--stream-budget 3000"})
api._save()
start = api.launch()
check("launch accepted", start.get("ok") is True, start)
if not start.get("ok"):
    sys.exit(1)

lines = []
final = None
last_seq = 0
deadline = time.time() + 25
while time.time() < deadline:
    snap = api.get_status(last_seq)
    for ln in snap["lines"]:
        lines.append(ln["text"])
        last_seq = max(last_seq, ln["seq"])
    if not snap["running"] and snap["exitCode"] is not None and snap["phase"] == "idle":
        final = snap
        break
    time.sleep(0.2)

check("process finished", final is not None)
text = "\n".join(lines)
if final:
    print("exitCode:", final["exitCode"], "zip:", final["zip"], "command:", final["command"])

check("exit code propagated (3)", final and final["exitCode"] == 3, final and final["exitCode"])
check("argv: --console series-x before --execute", "--console series-x --execute" in text, text[:300])
check("argv: extra args before -- separator", "--stream-budget 3000 -- -skipToIIS" in text, [ln for ln in lines if "argv" in ln])
check("env: LARP_ROOT", f"env LARP_ROOT={ROOT}" in text)
check("env: LARP_DATA_DIR default", "env LARP_DATA_DIR=" + str(ROOT / "data") in text)
check("env: LARP_SHADER_REPLACE", "env LARP_SHADER_REPLACE=" + str(ROOT / "bin" / "shader-replace") in text)
check("env: LARP_DLSS_PATH / FSR_PATH", "env LARP_DLSS_PATH=" + str(ROOT / "bin" / "dlss") in text and "env LARP_FSR_PATH=" + str(ROOT / "bin" / "fsr") in text)
check("env: PlayStation input", "env LARP_CONTROLS=pad" in text and "env LARP_PROMPTS=playstation" in text and "env LARP_DS_TRIGGERS=1" in text)
check("env: mouse/keyboard vars unset in pad mode", "env LARP_MOUSE_CAMERA=<unset>" in text and "env LARP_KEYBOARD_DRIVING=0" in text)
check("env: safe mode on", "env LARP_SAFE_MODE=1" in text)
check("env: LARP_CACHE_DIR left unset", "env LARP_CACHE_DIR=<unset>" in text)
check("cwd is Larp root", "cwd=" + str(ROOT) in text)
check("auto zip-logs ran", bool(final and final["zip"]) and Path(final["zip"]).is_file(), final and final["zip"])
check("launcher log file exists", Path(final["logPath"]).is_file() if final and final.get("logPath") else False, final and final.get("logPath"))

# ===========================================================================
# 4. Second launch: Series S + Xbox + keep intro
# ===========================================================================
api.cfg.update({"profile": "series-s", "inputMode": "xbox", "skipIntro": False, "safeMode": False, "extraArgs": ""})
lines2 = []
last_seq = 0
deadline = time.time() + 25
final2 = None
api.launch()
while time.time() < deadline:
    snap = api.get_status(last_seq)
    for ln in snap["lines"]:
        lines2.append(ln["text"])
        last_seq = max(last_seq, ln["seq"])
    if not snap["running"] and snap["exitCode"] is not None and snap["phase"] == "idle":
        final2 = snap
        break
    time.sleep(0.2)
text2 = "\n".join(lines2)
check("second launch finished", final2 is not None and final2["exitCode"] == 3)
check("argv: series-s, no -skipToIIS", "--console series-s --execute" in text2 and "-skipToIIS" not in text2, [ln for ln in lines2 if "argv" in ln])
check("env: Xbox input", "env LARP_PROMPTS=xbox" in text2 and "env LARP_CONTROLS=pad" in text2 and "env LARP_KEYBOARD_DRIVING=0" in text2)
check("env: no DS triggers, no safe mode", "env LARP_DS_TRIGGERS=<unset>" in text2 and "env LARP_SAFE_MODE=<unset>" in text2)

# ===========================================================================
# 5. Logs / backups / mods / tools
# ===========================================================================
log = api.read_log()
check("read_log prefers play.log", log["exists"] and log["path"].endswith("play.log") and "fake-larp: run game=" in log["text"], log.get("path"))

saves_file = ROOT / "data" / "7952987A" / "saves" / "slot1.sav"
check("fake game created saves", saves_file.is_file())
b = api.create_backup()
check("create_backup ok (2 files)", b.get("ok") and b.get("files") == 2, b)
bname = b.get("name", "")
check("backup listed", any(i["name"] == bname for i in api.list_backups()["items"]))
saves_file.write_text("changed-by-test", encoding="utf-8")
(ROOT / "data" / "7952987A" / "storage" / "profile.dat").write_text("changed", encoding="utf-8")
r = api.restore_backup(bname)
check("restore_backup ok", r.get("ok") is True, r)
check("restore reverted saves", saves_file.read_text(encoding="utf-8") == "fake-save-v2")
check("restore reverted storage", (ROOT / "data" / "7952987A" / "storage" / "profile.dat").read_text(encoding="utf-8") == "storage-v2")
check("pre-restore safety backup created", any(i["name"].startswith("pre-restore-") for i in api.list_backups()["items"]), [i["name"] for i in api.list_backups()["items"]])
check("restore rejects path traversal name", api.restore_backup("..\\config.json").get("ok") is False)

mod = ROOT / "mods" / "TestMod.asi"
mod.write_text("fake", encoding="utf-8")
lst = api.list_mods()
check("list_mods finds enabled mod", any(i["file"] == "TestMod.asi" and i["enabled"] for i in lst["items"]), lst)
t1 = api.toggle_mod("TestMod.asi")
check("toggle_mod disables (renames to .disabled)", t1.get("ok") and (ROOT / "mods" / "TestMod.asi.disabled").is_file() and not mod.exists(), t1)
mods2 = api.list_mods()["items"]
check("disabled mod shown disabled with clean name", mods2 and mods2[0]["enabled"] is False and mods2[0]["name"] == "TestMod.asi", mods2)
t2 = api.toggle_mod("TestMod.asi.disabled")
check("toggle_mod re-enables", t2.get("ok") and mod.exists() and not (ROOT / "mods" / "TestMod.asi.disabled").exists(), t2)
check("toggle_mod rejects unknown file", api.toggle_mod("nope.dll").get("ok") is False)

for tool, expect in (("config", "data_dir ="), ("startup-report", "startup-report:"), ("nv-profile", "shader heap"), ("zip-logs", "larp-logs-")):
    res = api.run_tool(tool)
    check(f"run_tool({tool})", res.get("ok") is True and expect in res.get("output", ""), res)

check("open_path rejects unknown kind", api.open_path("nope").get("ok") is False)
check("open_url rejects non-http", api.open_url("file:///c:/windows").get("ok") is False)
check("copy_text works", api.copy_text("larpcity").get("ok") is True)

# ===========================================================================
# 6. Auto-download: release picker, proxy, sha256, extraction
# ===========================================================================
fake_releases = [
    {"tag_name": "v9.9.9-rc.1", "prerelease": True, "draft": False, "assets": [{"name": "larp-v9.9.9-rc.1-windows-FULL.zip", "size": 1}]},
    {"tag_name": "v9.9.9", "prerelease": False, "draft": False, "assets": [
        {"name": "larp-v9.9.9-amd-windows-amd-FULL.zip", "size": 1},
        {"name": "larp-v9.9.9-arc-windows-arc-FULL.zip", "size": 1},
        {"name": "larp-v9.9.9-windows-UPDATE.zip", "size": 1},
        {"name": "larp-v9.9.9-windows-FULL.zip", "size": 1},
    ]},
]
rel, asset, _sums, pre = app.select_release_asset(fake_releases, "nvidia")
check("release picker prefers stable nvidia FULL", rel["tag_name"] == "v9.9.9" and asset["name"] == "larp-v9.9.9-windows-FULL.zip" and pre is False, asset)
rel, asset, _, _ = app.select_release_asset(fake_releases, "amd")
check("release picker picks AMD package for AMD", asset and asset["name"] == "larp-v9.9.9-amd-windows-amd-FULL.zip", asset)
rel, asset, _, _ = app.select_release_asset(fake_releases, "intel")
check("release picker picks Arc package for Intel", asset and asset["name"] == "larp-v9.9.9-arc-windows-arc-FULL.zip", asset)
rel, asset, _, pre = app.select_release_asset([fake_releases[0]], "nvidia")
check("release picker falls back to test build", rel and rel["tag_name"] == "v9.9.9-rc.1" and pre is True, rel)

check("proxied_url respects disabled switch", app.proxied_url("https://github.com/a/b.zip", {"proxyEnabled": False, "proxyPrefix": "https://gh-proxy.com/"}) == "https://github.com/a/b.zip")
check("proxied_url gh-proxy style prefix", app.proxied_url("https://github.com/a/b.zip", {"proxyEnabled": True, "proxyPrefix": "https://gh-proxy.com/"}) == "https://gh-proxy.com/https://github.com/a/b.zip")
check("proxied_url {url} placeholder", app.proxied_url("https://github.com/x/y.zip", {"proxyEnabled": True, "proxyPrefix": "https://m.test/p?u={url}"}) == "https://m.test/p?u=https://github.com/x/y.zip")
check("proxied_url leaves official LarpCity origin untouched", app.proxied_url("https://git.larpcity.xyz/larpcity/larp/releases/download/v1/x.zip", {"proxyEnabled": True, "proxyPrefix": "https://gh-proxy.com/"}) == "https://git.larpcity.xyz/larpcity/larp/releases/download/v1/x.zip")
check("proxied_url ignores non-http prefix", app.proxied_url("https://github.com/x/y.zip", {"proxyEnabled": True, "proxyPrefix": "not a url"}) == "https://github.com/x/y.zip")

api.cfg.update({"larpRoot": str(DL_TARGET), "proxyEnabled": True, "proxyPrefix": BASE_URL["base"] + "/mirror/{url}"})
api._save()
app.GITHUB_API = BASE_URL["base"] + "/api"
app.GITHUB_WEB = BASE_URL["base"]
app.LARP_ORIGIN = BASE_URL["base"]
api.cache_startup = app.resolve_cache_dirs(api.cfg)

if DL_TARGET.exists():
    shutil.rmtree(DL_TARGET, ignore_errors=True)
d0 = api.bootstrap()
check("target empty -> larpExe missing before download", d0["checks"]["larpExe"] is False)

st = api.start_runtime_download()
check("start_runtime_download accepted", st.get("ok") is True, st)
dl_final = None
deadline = time.time() + 30
while time.time() < deadline:
    s = api.get_download_status()
    if not s["busy"] and s["phase"] in ("done", "error", "cancelled"):
        dl_final = s
        break
    time.sleep(0.1)
if dl_final:
    print("download final:", {k: dl_final[k] for k in ("id", "phase", "asset", "release", "vendor", "viaProxy", "received", "total", "error", "target")})
check("download finished with phase=done", dl_final is not None and dl_final["phase"] == "done", dl_final)
first_id = dl_final["id"] if dl_final else 0
if dl_final and dl_final["phase"] == "done":
    check("selected stable FULL asset", dl_final["asset"] == ZIP_NAME and dl_final["release"] == "v9.9.9" and dl_final["vendor"] == "nvidia", dl_final)
    check("official release download verified via SHA256SUMS", dl_final["viaProxy"] is False and dl_final["url"].startswith(BASE_URL["base"]) and hits["sums"] >= 1, (dl_final.get("url"), hits))
    check("extracted larp.exe + shader-replace + dlss/fsr/d3d12",
          (DL_TARGET / "bin" / "larp.exe").is_file()
          and (DL_TARGET / "bin" / "shader-replace" / "vs_replace.hlsl").is_file()
          and (DL_TARGET / "bin" / "dlss" / "nvngx_dlss.dll").is_file()
          and (DL_TARGET / "bin" / "fsr" / "amd_fidelityfx.dll").is_file()
          and (DL_TARGET / "bin" / "D3D12" / "D3D12Core.dll").is_file()
          and not (DL_TARGET / "Larp").exists(), list(DL_TARGET.glob("**/*"))[:8])
    check("downloaded archive kept in cache downloads dir", Path(dl_final["zip"]).is_file() and Path(dl_final["zip"]).parent == CACHE_TMP / "downloads", dl_final.get("zip"))
    check("larpRoot auto-set to extracted target", Path(api.cfg["larpRoot"]) == DL_TARGET)
    d1 = api.bootstrap()
    check("checks now see larp.exe after download", d1["checks"]["larpExe"] is True and d1["checks"]["shaderReplace"] is True)

# direct download (proxy disabled) must hit /download without /mirror
api.cfg.update({"proxyEnabled": False, "proxyPrefix": "https://gh-proxy.com/"})
api._save()
mirror_before = hits["mirror"]
zip_before = hits["zip"]
st2 = api.start_runtime_download()
check("second download accepted", st2.get("ok") is True, st2)
dl2 = None
deadline = time.time() + 30
while time.time() < deadline:
    s = api.get_download_status()
    if s["id"] != first_id and not s["busy"] and s["phase"] in ("done", "error", "cancelled"):
        dl2 = s
        break
    time.sleep(0.1)
check("direct download (proxy off) finished", dl2 is not None and dl2["phase"] == "done" and dl2["viaProxy"] is False, dl2)
check("direct download bypassed mirror", hits["mirror"] == mirror_before and hits["zip"] > zip_before, (hits, mirror_before))

# ===========================================================================
# Summary
# ===========================================================================
_srv.shutdown()
failed = [n for n, ok in results if not ok]
print(f"\n==== {len(results) - len(failed)}/{len(results)} checks passed ====")
if failed:
    print("FAILED:", failed)
    sys.exit(2)
