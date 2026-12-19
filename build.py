"""Rebuild dist/LarpCityLauncher.exe.

Usage:  python build.py
Requires: pythonnet, pyinstaller  (pip install -r requirements.txt)
"""
from __future__ import annotations

import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
WEB = ROOT / "web"
LIBS = ROOT / "libs" / "webview2"
ICON = WEB / "assets" / "larpcity.ico"
DIST = ROOT / "dist"
BUILD = ROOT / "build"


def main() -> int:
    for p in (WEB / "index.html", LIBS / "Microsoft.Web.WebView2.Core.dll", LIBS / "WebView2Loader.dll"):
        if not p.is_file():
            print(f"missing required file: {p}", file=sys.stderr)
            return 1

    # ship only what the runtime needs from web/
    build_web = BUILD / "web-stage"
    if build_web.exists():
        shutil.rmtree(build_web, ignore_errors=True)
    shutil.copytree(WEB, build_web, ignore=shutil.ignore_patterns("_preview_*"))

    cmd = [
        sys.executable, "-m", "PyInstaller",
        "--noconfirm", "--clean", "--onefile", "--windowed",
        "--name", "LarpCityLauncher",
        "--icon", str(ICON),
        "--add-data", f"{build_web};web",
        "--add-data", f"{LIBS};libs/webview2",
        "--distpath", str(DIST),
        "--workpath", str(BUILD),
        "--specpath", str(BUILD),
        str(ROOT / "app.py"),
    ]
    print(" ".join(cmd))
    rc = subprocess.call(cmd)
    if rc == 0:
        print("built:", DIST / "LarpCityLauncher.exe")
    return rc


if __name__ == "__main__":
    raise SystemExit(main())
