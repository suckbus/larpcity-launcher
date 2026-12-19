"""Hermetic tests for version detection and updates in LarpCity Launcher (no internet).

Run from the project root:  python _test/selftest_updates.py
"""
from __future__ import annotations

import hashlib
import json
import os
import shutil
import sys
import tempfile
import threading
import time
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

passed = 0
failed: list[str] = []


def check(name: str, cond: bool, detail=None):
    global passed
    if cond:
        passed += 1
        print("ok  ", name)
    else:
        failed.append(name)
        print("FAIL", name, "->", detail)


def main() -> int:
    tmp = Path(tempfile.mkdtemp(prefix="lcl-updates-"))
    srv = None
    saved_env = {k: os.environ.get(k) for k in ("LARPCITY_GITHUB_API", "LARPCITY_GITHUB_WEB", "LARPCITY_LARP_ORIGIN", "LARPCITY_CACHE_DIR")}
    try:
        srv_dir = tmp / "srv"
        srv_dir.mkdir()
        self_exe = srv_dir / "LarpCityLauncher.exe"
        self_exe.write_bytes(b"MZ-new-launcher" + b"0" * 1024)
        self_sha = hashlib.sha256(self_exe.read_bytes()).hexdigest()

        zpath = srv_dir / "larp-v1.4-windows-FULL-nvidia.zip"
        with zipfile.ZipFile(zpath, "w") as zf:
            zf.writestr("Larp/bin/larp.exe", "MZ-larp-new")
            zf.writestr("Larp/BUILD.txt", "LarpCity v1.4 - Windows NVIDIA (FULL) [Stable]\nCommit: abcdef1234\n")
            zf.writestr("Larp/README.txt", "new readme")
        zip_bytes = zpath.read_bytes()
        zip_sha = hashlib.sha256(zip_bytes).hexdigest()
        release_flag = {"v14": True}

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, fmt, *args):
                pass

            def do_GET(self):
                p = self.path.split("?")[0]
                base = f"http://127.0.0.1:{srv.server_address[1]}"

                def asset(name, size, digest, url_name=None):
                    return {"name": name, "size": size, "digest": "sha256:" + digest,
                            "browser_download_url": f"{base}/assets/{url_name or name}"}

                if p == "/api/v1/repos/larpcity/larp/releases":
                    if release_flag["v14"]:
                        data = [{"tag_name": "v1.4", "name": "LarpCity v1.4", "prerelease": False, "draft": False,
                                 "published_at": "2026-12-20T00:00:00Z", "body": "notes",
                                 "assets": [asset("larp-v1.4-windows-FULL-nvidia.zip", len(zip_bytes), zip_sha),
                                            {"name": "SHA256SUMS.txt", "size": 0, "browser_download_url": f"{base}/assets/SHA256SUMS.txt"}]}]
                    else:
                        data = [{"tag_name": "v1.4-rc.2", "name": "LarpCity v1.4-rc.2", "prerelease": True, "draft": False,
                                 "published_at": "2026-12-17T00:00:00Z", "body": "",
                                 "assets": [asset("larp-v1.4-rc.2-windows-FULL-nvidia.zip", 1, "0" * 64)]}]
                elif p == "/repos/suckbus/larpcity-launcher/releases/latest":
                    if release_flag.get("self", True):
                        data = {"tag_name": "v1.4.0", "name": "LarpCity Launcher v1.4.0", "prerelease": False, "draft": False,
                                "published_at": "2026-12-20T00:00:00Z",
                                "assets": [asset("LarpCityLauncher.exe", self_exe.stat().st_size, self_sha)]}
                    else:
                        data = {"tag_name": "v1.3.0", "name": "LarpCity Launcher v1.3.0", "prerelease": False, "draft": False,
                                "assets": [asset("LarpCityLauncher.exe", self_exe.stat().st_size, self_sha)]}
                elif p == "/assets/SHA256SUMS.txt":
                    b = f"{zip_sha}  larp-v1.4-windows-FULL-nvidia.zip\n".encode()
                    self.send_response(200)
                    self.send_header("Content-Length", str(len(b)))
                    self.end_headers()
                    self.wfile.write(b)
                    return
                elif p.startswith("/assets/"):
                    fp = srv_dir / p.split("/")[-1]
                    if not fp.is_file():
                        self.send_error(404)
                        return
                    b = fp.read_bytes()
                    self.send_response(200)
                    self.send_header("Content-Length", str(len(b)))
                    self.end_headers()
                    self.wfile.write(b)
                    return
                else:
                    self.send_error(404)
                    return
                b = json.dumps(data).encode()
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(b)))
                self.end_headers()
                self.wfile.write(b)

        srv = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        port = srv.server_address[1]
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        os.environ["LARPCITY_GITHUB_API"] = f"http://127.0.0.1:{port}"
        os.environ["LARPCITY_GITHUB_WEB"] = f"http://127.0.0.1:{port}"
        os.environ["LARPCITY_LARP_ORIGIN"] = f"http://127.0.0.1:{port}"
        os.environ["LARPCITY_CACHE_DIR"] = str(tmp / "cache")
        sys.path.insert(0, str(ROOT))
        import app  # noqa: E402

        app.CONFIG_PATH = tmp / "launcher-config.json"

        check("version_newer handles rc/prerelease ordering",
              app.version_newer("1.4", "1.4-rc.2") and app.version_newer("1.4-rc.10", "1.4-rc.2")
              and not app.version_newer("1.3.1", "1.4-rc.2") and not app.version_newer("1.4-rc.2", "1.4-rc.2"))

        larp_root = tmp / "Larp"
        (larp_root / "bin").mkdir(parents=True)
        (larp_root / "bin" / "larp.exe").write_bytes(b"MZ-larp-old")
        (larp_root / "BUILD.txt").write_text(
            "LarpCity v1.4-rc.2 - Windows NVIDIA (FULL) [Test]\nCommit: d659cb9a8f767c9dcc6a5c412fabce8f62fdfca8\n",
            encoding="utf-8")
        (larp_root / "game-dir.txt").write_text("", encoding="utf-8")
        detected = app.detect_larp_runtime(larp_root)
        check("detect_larp_runtime parses BUILD.txt",
              detected["installed"] == "1.4-rc.2" and detected["channel"] == "test"
              and detected["commit"].startswith("d659cb9a"), detected)

        api = app.Api()
        with api._lock:
            api.cfg["larpRoot"] = str(larp_root)
            api.cfg["proxyEnabled"] = False
            api.cfg["updateRepo"] = "suckbus/larpcity-launcher"
        api._save()

        res = api.check_updates()
        check("check_updates: self + runtime both report updates",
              res["self"]["current"] == app.APP_VERSION and res["self"]["latest"] == "1.4.0"
              and res["self"]["hasUpdate"] is True and res["self"]["asset"] == "LarpCityLauncher.exe"
              and res["runtime"]["installed"] == "1.4-rc.2" and res["runtime"]["latest"] == "1.4"
              and res["runtime"]["hasUpdate"] is True and res["runtime"]["error"] == ""
              and res["self"]["error"] == "", res)

        # self-update: source mode downloads the new exe without replacing itself
        r = api.start_self_update()
        check("start_self_update accepted", r.get("ok") is True, r)
        st = None
        for _ in range(200):
            st = api.get_update_status()
            if not st["busy"]:
                break
            time.sleep(0.05)
        check("self update downloads new exe (source mode: message=downloaded)",
              st and st["phase"] == "done" and st["message"] == "downloaded" and st["version"] == "1.4.0"
              and Path(st["target"]).is_file() and Path(st["target"]).read_bytes() == self_exe.read_bytes(), st)

        # runtime update via the existing downloader
        r = api.start_runtime_download()
        check("start_runtime_download accepted", r.get("ok") is True, r)
        dl = None
        for _ in range(400):
            dl = api.get_download_status()
            if not dl["busy"]:
                break
            time.sleep(0.05)
        check("runtime update extracts the new FULL package",
              dl and dl["phase"] == "done" and dl["error"] == ""
              and (larp_root / "bin" / "larp.exe").read_bytes() == b"MZ-larp-new"
              and (larp_root / "BUILD.txt").read_text(encoding="utf-8").startswith("LarpCity v1.4 -"), dl)

        res2 = api.check_updates()
        check("after runtime update the runtime is up to date",
              res2["runtime"]["installed"] == "1.4" and res2["runtime"]["hasUpdate"] is False, res2["runtime"])

        # no-op path: self release equals current version
        app.SELF_UPDATE_REPO_ORIG = app.SELF_UPDATE_REPO
        release_flag["self"] = False
        import importlib
        res3 = None
        orig_api_get = app.http_get_json

        def fake_get(url, cfg=None, timeout=30):
            if "suckbus/larpcity-launcher" in url:
                return {"tag_name": "v1.3.0", "name": "same", "prerelease": False,
                        "assets": [{"name": "LarpCityLauncher.exe", "size": 10, "browser_download_url": "http://127.0.0.1/x.exe"}]}
            return orig_api_get(url, cfg, timeout)

        app.http_get_json = fake_get
        try:
            res3 = api.check_updates()
        finally:
            app.http_get_json = orig_api_get
        check("same-version release is not flagged as update",
              res3["self"]["latest"] == "1.3.0" and res3["self"]["hasUpdate"] is False, res3["self"])

        # cancel without running task
        check("cancel_self_update without task returns not-busy", api.cancel_self_update().get("ok") is False)
    finally:
        for k, v in saved_env.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        if srv is not None:
            try:
                srv.shutdown()
                srv.server_close()
            except Exception:
                pass
        shutil.rmtree(tmp, ignore_errors=True)

    print(f"\n{passed} checks passed, {len(failed)} failed")
    if failed:
        print("FAILED:", failed)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
