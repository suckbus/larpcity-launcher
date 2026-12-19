"""
LarpCity Launcher - a VODKA-style desktop launcher for LarpCity (larpcity/larp).

Backend: Python + pywebview (WebView2 on Windows). The UI lives in web/.
No PowerShell, no external runtime besides the bundled Python interpreter.
"""

from __future__ import annotations

import ctypes
import hashlib
import json
import os
import platform
import re
import shlex
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import webbrowser
import zipfile
from collections import deque
from functools import lru_cache
from pathlib import Path

APP_NAME = "LarpCity Launcher"
APP_VERSION = "1.3.0"
GAME_EXE = "game_scarlett_master.exe"
LARP_EXE_REL = ("bin", "larp.exe")
CREATE_NO_WINDOW = 0x08000000 if os.name == "nt" else 0

# Portable cache folder created beside the exe (e.g. Larp\LarpCityLauncher-data).
CACHE_DIR_NAME = "LarpCityLauncher-data"
DEFAULT_PROXY_PREFIX = "https://gh-proxy.com/"
FALLBACK_PROXY_PREFIXES = ("https://gh-proxy.com/", "https://ghfast.top/")

# Release metadata source. Overridable for self-tests / mirrors.
GITHUB_API = os.environ.get("LARPCITY_GITHUB_API", "https://api.github.com").rstrip("/")
GITHUB_WEB = os.environ.get("LARPCITY_GITHUB_WEB", "https://github.com").rstrip("/")
RELEASE_REPO = "larpcity/larp"
# LarpCity publishes its releases on its own Forgejo (GitHub larpcity/larp has been DMCA-blocked since 2026-12-16).
LARP_ORIGIN = os.environ.get("LARPCITY_LARP_ORIGIN", "https://git.larpcity.xyz").rstrip("/")
# The launcher's own GitHub repository (Release assets are the launcher exe itself).
SELF_UPDATE_REPO = os.environ.get("LARPCITY_UPDATE_REPO", "suckbus/larpcity-launcher")

DEFAULT_CONFIG = {
    "lang": "",
    "theme": "ember",
    "customTokens": {},
    "larpRoot": "",
    "gameDir": "",
    "profile": "series-s",
    "inputMode": "kbm",
    "skipIntro": True,
    "safeMode": False,
    "autoZipLogs": True,
    "extraArgs": "",
    # empty = default beside the exe; otherwise a user-chosen WebView2/download cache folder
    "cacheDir": "",
    # GitHub release download acceleration (applied to release asset URLs only)
    "proxyEnabled": False,
    "proxyPrefix": DEFAULT_PROXY_PREFIX,
    # Launcher self-update repository on GitHub (owner/repo)
    "updateRepo": SELF_UPDATE_REPO,
}

THREAD_ENV_CLEANUP = (
    "LARP_CONTROLS",
    "LARP_CONTROLS_INI",
    "LARP_PROMPTS",
    "LARP_MOUSE_CAMERA",
    "LARP_KEYBOARD_DRIVING",
    "LARP_VEHICLE_AUTO_CENTER",
    "LARP_DS_TRIGGERS",
    "LARP_SAFE_MODE",
)


# ---------------------------------------------------------------------------
# Paths / config
# ---------------------------------------------------------------------------

def resource_dir() -> Path:
    if getattr(sys, "frozen", False):
        return Path(getattr(sys, "_MEIPASS", Path(sys.executable).parent))
    return Path(__file__).resolve().parent


def exe_dir() -> Path:
    if getattr(sys, "frozen", False):
        return Path(sys.executable).resolve().parent
    return Path(__file__).resolve().parent


def _dir_writable(path: Path) -> bool:
    try:
        path.mkdir(parents=True, exist_ok=True)
        probe = path / f".write-probe-{os.getpid()}"
        probe.write_text("ok", encoding="utf-8")
        probe.unlink()
        return True
    except Exception:
        return False


def pick_config_path() -> Path:
    portable = exe_dir() / "launcher-config.json"
    if portable.exists():
        return portable
    if _dir_writable(exe_dir()):
        return portable
    fallback = Path(os.environ.get("APPDATA") or str(Path.home())) / "LarpCityLauncher"
    fallback.mkdir(parents=True, exist_ok=True)
    return fallback / "config.json"


CONFIG_PATH = pick_config_path()


def legacy_cache_dir() -> Path:
    """Pre-1.1 fixed location, kept as a compatibility fallback."""
    base = Path(os.environ.get("LOCALAPPDATA") or tempfile.gettempdir()) / "LarpCityLauncher"
    return base / "WebView2"


def _cache_root_writable(root: Path) -> bool:
    try:
        root.mkdir(parents=True, exist_ok=True)
        (root / "downloads").mkdir(exist_ok=True)
        probe = root / f".write-probe-{os.getpid()}"
        probe.write_text("ok", encoding="utf-8")
        probe.unlink()
        return True
    except Exception:
        return False


def resolve_cache_dirs(cfg: dict, base_exe_dir: Path | None = None, legacy: Path | None = None) -> dict:
    """Resolve where WebView2 data and downloads live.

    Priority:
      1. LARPCITY_CACHE_DIR env override (data root)
      2. cfg["cacheDir"] (custom data root)
      3. <exe dir>/LarpCityLauncher-data              (portable default)
      4. %LOCALAPPDATA%/LarpCityLauncher/WebView2      (legacy fallback when exe dir is read-only)
      5. %TEMP%/LarpCityLauncher                       (last resort)
    """
    exe_base = Path(base_exe_dir) if base_exe_dir else exe_dir()
    legacy_dir = Path(legacy) if legacy else legacy_cache_dir()
    portable_root = exe_base / CACHE_DIR_NAME
    env_dir = clean_dir(os.environ.get("LARPCITY_CACHE_DIR", ""))
    custom = clean_dir(cfg.get("cacheDir", ""))

    def make(root: Path, source: str) -> dict:
        return {
            "source": source,
            "data_root": str(root),
            "webview": str(root / "WebView2"),
            "downloads": str(root / "downloads"),
        }

    chosen = None
    if env_dir and _cache_root_writable(Path(env_dir)):
        chosen = make(Path(env_dir), "env")
    if chosen is None and custom and _cache_root_writable(Path(custom)):
        chosen = make(Path(custom), "custom")
    if chosen is None:
        if _cache_root_writable(portable_root):
            chosen = make(portable_root, "portable")
        elif _cache_root_writable(legacy_dir.parent):
            # root = ...\LarpCityLauncher, so webview = ...\LarpCityLauncher\WebView2 (old path)
            chosen = make(legacy_dir.parent, "legacy")
        else:
            tmp_root = Path(tempfile.gettempdir()) / "LarpCityLauncher"
            _cache_root_writable(tmp_root)
            chosen = make(tmp_root, "fallback")
    chosen.update({
        "defaultPortable": str(portable_root),
        "defaultWebview": str(portable_root / "WebView2"),
        "legacy": str(legacy_dir),
        "legacyRoot": str(legacy_dir.parent),
        "custom": custom,
        "envOverride": env_dir,
    })
    return chosen


def load_config() -> dict:
    cfg = dict(DEFAULT_CONFIG)
    try:
        raw = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
        if isinstance(raw, dict):
            for k, v in raw.items():
                if k in cfg and v is not None:
                    cfg[k] = v
    except Exception:
        pass
    if not isinstance(cfg.get("customTokens"), dict):
        cfg["customTokens"] = {}
    return cfg


def persist_config(cfg: dict) -> None:
    CONFIG_PATH.parent.mkdir(parents=True, exist_ok=True)
    tmp = CONFIG_PATH.with_suffix(".tmp")
    tmp.write_text(json.dumps(cfg, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp, CONFIG_PATH)


def clean_dir(value: str) -> str:
    value = (value or "").strip().strip('"').strip("'")
    if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
        value = value[1:-1]
    return value.strip()


def read_game_dir_txt(root: Path) -> str:
    """Read Larp\\game-dir.txt (UTF-8 first, then the system ANSI code page)."""
    path = root / "game-dir.txt"
    if not path.is_file():
        return ""
    data = path.read_bytes()
    for enc in ("utf-8-sig", "mbcs", "latin-1"):
        try:
            text = data.decode(enc)
            break
        except Exception:
            continue
    else:
        return ""
    lines = [ln.strip().strip('"') for ln in text.splitlines() if ln.strip()]
    return lines[0] if lines else ""


def write_game_dir_txt(root: Path, game_dir: str) -> None:
    try:
        root.mkdir(parents=True, exist_ok=True)
        (root / "game-dir.txt").write_bytes((game_dir + "\r\n").encode("utf-8"))
    except Exception:
        pass


# ---------------------------------------------------------------------------
# System inspection
# ---------------------------------------------------------------------------

@lru_cache(maxsize=1)
def hardware_info() -> dict:
    info = {
        "cpu": "",
        "gpu": "",
        "gpuVendor": "",
        "vramMb": 0,
        "ramMb": 0,
        "os": "",
        "webview2": "",
    }
    if os.name == "nt":
        try:
            import winreg
        except Exception:
            winreg = None
        if winreg:
            # CPU
            try:
                with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE,
                                    r"HARDWARE\DESCRIPTION\System\CentralProcessor\0") as k:
                    info["cpu"] = str(winreg.QueryValueEx(k, "ProcessorNameString")[0]).strip()
            except Exception:
                pass
            # OS
            try:
                with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE,
                                    r"SOFTWARE\Microsoft\Windows NT\CurrentVersion") as k:
                    product = str(winreg.QueryValueEx(k, "ProductName")[0])
                    build = str(winreg.QueryValueEx(k, "CurrentBuild")[0])
                    try:
                        disp = str(winreg.QueryValueEx(k, "DisplayVersion")[0])
                    except Exception:
                        disp = ""
                    info["os"] = f"{product} {disp} (build {build})".replace("  ", " ").strip()
            except Exception:
                pass
            # GPU / VRAM
            best = None
            base = r"SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}"
            try:
                with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, base) as root_key:
                    idx = 0
                    while True:
                        try:
                            sub = winreg.EnumKey(root_key, idx)
                        except OSError:
                            break
                        idx += 1
                        if not re.fullmatch(r"\d{4}", sub):
                            continue
                        try:
                            with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, base + "\\" + sub) as k:
                                desc = str(winreg.QueryValueEx(k, "DriverDesc")[0])
                                try:
                                    prov = str(winreg.QueryValueEx(k, "ProviderName")[0])
                                except Exception:
                                    prov = ""
                                vram = 0
                                for val_name in ("HardwareInformation.qwMemorySize", "HardwareInformation.MemorySize"):
                                    try:
                                        v = winreg.QueryValueEx(k, val_name)[0]
                                        if isinstance(v, (bytes, bytearray)):
                                            v = int.from_bytes(v[:8], "little")
                                        vram = max(vram, int(v))
                                    except Exception:
                                        continue
                                if not desc or "Microsoft Basic" in desc:
                                    continue
                                cand = (vram, desc, prov)
                                if best is None or cand[0] > best[0]:
                                    best = cand
                        except Exception:
                            continue
            except Exception:
                pass
            if best:
                vram, desc, prov = best
                info["gpu"] = desc
                info["vramMb"] = int(round(vram / (1024 * 1024))) if vram else 0
                blob = (desc + " " + prov).lower()
                if "nvidia" in blob:
                    info["gpuVendor"] = "NVIDIA"
                elif "amd" in blob or "advanced micro" in blob or "ati " in blob:
                    info["gpuVendor"] = "AMD"
                elif "intel" in blob:
                    info["gpuVendor"] = "Intel"
            # WebView2 runtime
            for base_dir in (r"C:\Program Files (x86)\Microsoft\EdgeWebView\Application",
                             r"C:\Program Files\Microsoft\EdgeWebView\Application"):
                try:
                    vers = [d for d in os.listdir(base_dir) if os.path.isdir(os.path.join(base_dir, d))]
                    if vers:
                        info["webview2"] = sorted(vers)[-1]
                        break
                except Exception:
                    continue

    # RAM (works everywhere on Windows)
    try:
        if os.name == "nt":
            class MEMORYSTATUSEX(ctypes.Structure):
                _fields_ = [
                    ("dwLength", ctypes.c_ulong),
                    ("dwMemoryLoad", ctypes.c_ulong),
                    ("ullTotalPhys", ctypes.c_ulonglong),
                    ("ullAvailPhys", ctypes.c_ulonglong),
                    ("ullTotalPageFile", ctypes.c_ulonglong),
                    ("ullAvailPageFile", ctypes.c_ulonglong),
                    ("ullTotalVirtual", ctypes.c_ulonglong),
                    ("ullAvailVirtual", ctypes.c_ulonglong),
                    ("ullAvailExtendedVirtual", ctypes.c_ulonglong),
                ]

            stat = MEMORYSTATUSEX()
            stat.dwLength = ctypes.sizeof(MEMORYSTATUSEX)
            if ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(stat)):
                info["ramMb"] = int(round(stat.ullTotalPhys / (1024 * 1024)))
    except Exception:
        pass

    if not info["os"]:
        info["os"] = platform.platform()
    return info


# ---------------------------------------------------------------------------
# Launch environment (mirrors docs/launchers/*.bat from larpcity/larp)
# ---------------------------------------------------------------------------

def build_launch(cfg: dict):
    root = Path(clean_dir(cfg.get("larpRoot", "")))
    game_dir = Path(clean_dir(cfg.get("gameDir", "")))
    larp_exe = root.joinpath(*LARP_EXE_REL)
    game_exe = game_dir / GAME_EXE

    args = [
        str(larp_exe),
        "run",
        str(game_exe),
        "--console",
        cfg.get("profile", "series-s") if cfg.get("profile") in ("series-s", "series-x") else "series-s",
        "--execute",
    ]
    extra = (cfg.get("extraArgs") or "").strip()
    if extra:
        try:
            extra_parts = shlex.split(extra, posix=False)
        except Exception:
            extra_parts = extra.split()
        args += [p.strip('"') for p in extra_parts]
    if cfg.get("skipIntro", True):
        # everything after "--" is forwarded to the game itself
        args += ["--", "-skipToIIS"]

    if root.is_dir():
        for sub in ("data", "logs", "mods"):
            try:
                (root / sub).mkdir(parents=True, exist_ok=True)
            except Exception:
                pass

    env = os.environ.copy()
    for key in THREAD_ENV_CLEANUP:
        env.pop(key, None)

    env["LARP_ROOT"] = str(root)
    env.setdefault("LARP_DATA_DIR", str(root / "data"))
    env["LARP_DLSS_PATH"] = str(root / "bin" / "dlss")
    env["LARP_FSR_PATH"] = str(root / "bin" / "fsr")
    env["LARP_SHADER_REPLACE"] = str(root / "bin" / "shader-replace")
    env["LARP_DISPLAY_MODE"] = "borderless"
    env["LARP_PRELOAD_THREADS"] = "high"

    mode = cfg.get("inputMode", "kbm")
    if mode == "xbox":
        env["LARP_CONTROLS"] = "pad"
        env["LARP_PROMPTS"] = "xbox"
        env["LARP_KEYBOARD_DRIVING"] = "0"
    elif mode == "ps":
        env["LARP_CONTROLS"] = "pad"
        env["LARP_PROMPTS"] = "playstation"
        env["LARP_DS_TRIGGERS"] = "1"
        env["LARP_KEYBOARD_DRIVING"] = "0"
    else:
        env["LARP_CONTROLS"] = "mnk"
        env["LARP_CONTROLS_INI"] = str(root / "controls.ini")
        env["LARP_PROMPTS"] = "keys"
        env["LARP_MOUSE_CAMERA"] = "direct"
        env["LARP_KEYBOARD_DRIVING"] = "1"
        env["LARP_VEHICLE_AUTO_CENTER"] = "0"

    if cfg.get("safeMode"):
        env["LARP_SAFE_MODE"] = "1"

    return args, env, root


def decode_bytes(data: bytes) -> str:
    if not data:
        return ""
    for enc in ("utf-8", "mbcs", "latin-1"):
        try:
            return data.decode(enc)
        except Exception:
            continue
    return data.decode("utf-8", "replace")


def run_capture(args, cwd=None, env=None, timeout=40):
    started = time.time()
    try:
        proc = subprocess.run(
            args,
            cwd=str(cwd) if cwd else None,
            env=env,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            timeout=timeout,
            creationflags=CREATE_NO_WINDOW,
        )
        out = decode_bytes(proc.stdout)
        return {"ok": proc.returncode == 0, "code": proc.returncode, "output": out,
                "durationMs": int((time.time() - started) * 1000)}
    except subprocess.TimeoutExpired as exc:
        out = decode_bytes(exc.stdout or b"")
        return {"ok": False, "code": -1, "output": out + f"\n[timeout after {timeout}s]",
                "durationMs": int((time.time() - started) * 1000)}
    except Exception as exc:
        return {"ok": False, "code": -1, "output": str(exc),
                "durationMs": int((time.time() - started) * 1000)}


def is_admin() -> bool:
    try:
        return bool(ctypes.windll.shell32.IsUserAnAdmin())
    except Exception:
        return False


def shell_run_as_admin(exe: Path, params: str, cwd: Path):
    """Trigger a UAC prompt for one command (nv-profile needs Administrator)."""
    try:
        rc = ctypes.windll.shell32.ShellExecuteW(None, "runas", str(exe), params, str(cwd), 1)
        return rc > 32
    except Exception:
        return False


def set_clipboard_text(text: str) -> bool:
    if os.name != "nt":
        return False
    try:
        kernel32 = ctypes.windll.kernel32
        user32 = ctypes.windll.user32
        user32.OpenClipboard(None)
        try:
            user32.EmptyClipboard()
            data = (text + "\0").encode("utf-16-le")
            kernel32.GlobalAlloc.restype = ctypes.c_void_p
            kernel32.GlobalLock.restype = ctypes.c_void_p
            kernel32.GlobalLock.argtypes = [ctypes.c_void_p]
            kernel32.GlobalUnlock.argtypes = [ctypes.c_void_p]
            user32.SetClipboardData.argtypes = [ctypes.c_uint, ctypes.c_void_p]
            handle = kernel32.GlobalAlloc(0x0002, len(data))
            if not handle:
                return False
            ptr = kernel32.GlobalLock(handle)
            ctypes.memmove(ptr, data, len(data))
            kernel32.GlobalUnlock(handle)
            user32.SetClipboardData(13, handle)  # CF_UNICODETEXT
        finally:
            user32.CloseClipboard()
        return True
    except Exception:
        return False


# ---------------------------------------------------------------------------
# Launch manager
# ---------------------------------------------------------------------------

class LaunchManager:
    def __init__(self, api_get_cfg):
        self._get_cfg = api_get_cfg
        self.lock = threading.Lock()
        self.proc = None
        self.lines = deque(maxlen=4000)
        self.seq = 0
        self.started_at = None
        self.ended_at = None
        self.exit_code = None
        self.starting = False
        self.stopping = False
        self.phase = "idle"  # idle | starting | running | stopping | zipping
        self.log_path = None
        self.zip_path = None
        self.command_preview = ""

    def snapshot(self, since: int = 0) -> dict:
        with self.lock:
            running = self.proc is not None and self.proc.poll() is None
            new_lines: list[dict] = []
            for s, text in reversed(self.lines):
                if s <= since:
                    break
                new_lines.append({"seq": s, "text": text})
            new_lines.reverse()
            return {
                "running": running,
                "starting": self.starting,
                "stopping": self.stopping,
                "phase": self.phase,
                "pid": self.proc.pid if self.proc is not None else None,
                "startedAt": int(self.started_at * 1000) if self.started_at else None,
                "endedAt": int(self.ended_at * 1000) if self.ended_at else None,
                "exitCode": self.exit_code,
                "lines": new_lines,
                "logPath": str(self.log_path) if self.log_path else "",
                "zip": self.zip_path or "",
                "command": self.command_preview,
            }

    def _emit(self, proc, text: str, log_file=None):
        with self.lock:
            for raw in text.splitlines() or [""]:
                self.seq += 1
                self.lines.append((self.seq, raw))
        if log_file is not None:
            try:
                log_file.write(raw + "\n")
                log_file.flush()
            except Exception:
                pass

    def start(self) -> dict:
        with self.lock:
            if self.proc is not None and self.proc.poll() is None:
                return {"ok": False, "error": "already-running"}
            if self.starting:
                return {"ok": False, "error": "already-starting"}
            self.starting = True
            self.stopping = False
            self.exit_code = None
            self.ended_at = None
            self.zip_path = None

        try:
            cfg = self._get_cfg()
            root = Path(clean_dir(cfg.get("larpRoot", "")))
            game_dir = Path(clean_dir(cfg.get("gameDir", "")))
            larp_exe = root.joinpath(*LARP_EXE_REL)
            game_exe = game_dir / GAME_EXE
            if not larp_exe.is_file():
                raise RuntimeError("larp-exe-missing")
            if not game_exe.is_file():
                raise RuntimeError("game-exe-missing")

            args, env, cwd = build_launch(cfg)
            self.command_preview = subprocess.list2cmdline(args)
            logs_dir = root / "logs"
            logs_dir.mkdir(parents=True, exist_ok=True)
            log_path = logs_dir / f"launcher-{time.strftime('%Y%m%d-%H%M%S')}.log"

            with self.lock:
                self.lines.clear()
                self.seq = 0

            proc = subprocess.Popen(
                args,
                cwd=str(cwd),
                env=env,
                stdin=subprocess.DEVNULL,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                creationflags=CREATE_NO_WINDOW,
            )
            with self.lock:
                self.proc = proc
                self.started_at = time.time()
                self.log_path = log_path
                self.phase = "running"
                self.starting = False

            threading.Thread(target=self._watch, args=(proc, log_path, cfg, env), daemon=True).start()
            return {"ok": True, "pid": proc.pid, "logPath": str(log_path), "command": self.command_preview}
        except Exception as exc:
            with self.lock:
                self.starting = False
                self.phase = "idle"
            return {"ok": False, "error": str(exc)}

    def _watch(self, proc, log_path: Path, cfg: dict, env: dict):
        try:
            with open(log_path, "a", encoding="utf-8", errors="replace") as log_file:
                log_file.write(f"# {APP_NAME} {APP_VERSION}\n# {self.command_preview}\n")
                stream = proc.stdout
                if stream is not None:
                    for raw in iter(stream.readline, b""):
                        text = decode_bytes(raw).rstrip("\r\n")
                        self._emit(proc, text, log_file)
            rc = proc.wait()
        except Exception as exc:
            rc = -1
            self._emit(proc, f"[launcher] {exc}")

        auto_zip = bool(cfg.get("autoZipLogs", True)) and rc != 0
        with self.lock:
            self.stopping = False
            self.phase = "zipping" if auto_zip else "idle"
            if not auto_zip:
                self.exit_code = rc
                self.ended_at = time.time()

        if not auto_zip:
            return

        try:
            root = Path(clean_dir(cfg.get("larpRoot", "")))
            larp_exe = root.joinpath(*LARP_EXE_REL)
            self._emit(proc, f"[launcher] larp exited with code {rc}; running zip-logs ...")
            res = run_capture([str(larp_exe), "zip-logs"], cwd=root, env=env, timeout=90)
            for ln in res["output"].splitlines():
                self._emit(proc, ln)
            self.zip_path = self._find_newest_zip(root / "logs") or ""
            if self.zip_path:
                self._emit(proc, f"[launcher] log bundle: {self.zip_path}")
        except Exception as exc:
            self._emit(proc, f"[launcher] zip-logs failed: {exc}")
        finally:
            with self.lock:
                self.exit_code = rc
                self.ended_at = time.time()
                self.phase = "idle"

    @staticmethod
    def _find_newest_zip(logs_dir: Path) -> str:
        try:
            zips = sorted(logs_dir.glob("larp-logs-*.zip"), key=lambda p: p.stat().st_mtime, reverse=True)
            return str(zips[0]) if zips else ""
        except Exception:
            return ""

    def stop(self) -> dict:
        with self.lock:
            proc = self.proc
            if proc is None or proc.poll() is not None:
                return {"ok": False, "error": "not-running"}
            self.stopping = True
            self.phase = "stopping"
            pid = proc.pid
        try:
            subprocess.run(
                ["taskkill", "/PID", str(pid), "/T", "/F"],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                creationflags=CREATE_NO_WINDOW,
                timeout=15,
            )
            return {"ok": True}
        except Exception as exc:
            with self.lock:
                self.stopping = False
            return {"ok": False, "error": str(exc)}


# ---------------------------------------------------------------------------
# Runtime auto-download (GitHub release assets, optional gh-proxy style mirror)
# ---------------------------------------------------------------------------

class DownloadCancelled(Exception):
    pass


def larp_releases_url() -> str:
    """Official LarpCity release feed (Forgejo API, GitHub-compatible release objects)."""
    return f"{LARP_ORIGIN}/api/v1/repos/{RELEASE_REPO}/releases?limit=12"


def _is_github_host(url: str) -> bool:
    try:
        host = (urllib.parse.urlparse(url).hostname or "").lower()
    except Exception:
        return False
    return host in ("github.com", "api.github.com", "raw.githubusercontent.com", "codeload.github.com") or host.endswith(".githubusercontent.com")


def _mirror_wrap(prefix: str, url: str) -> str:
    prefix = str(prefix or "").strip()
    if not re.match(r"^https?://", prefix):
        return ""
    if "{url}" in prefix:
        return prefix.replace("{url}", url)
    return prefix.rstrip("/") + "/" + url


def api_url_candidates(url: str, cfg: dict | None = None) -> list[str]:
    """Direct GitHub URL first (fast when reachable), then the configured mirror and built-in mirrors."""
    out = [url]
    if not _is_github_host(url):
        return out
    prefixes: list[str] = []
    if cfg:
        primary = str(cfg.get("proxyPrefix") or "").strip()
        if cfg.get("proxyEnabled") and primary:
            prefixes.append(primary)
    for p in FALLBACK_PROXY_PREFIXES:
        if p not in prefixes:
            prefixes.append(p)
    for p in prefixes:
        wrapped = _mirror_wrap(p, url)
        if wrapped and wrapped not in out:
            out.append(wrapped)
    return out


def http_get_bytes(url: str, cfg: dict | None = None, timeout: float = 30, accept: str = "application/vnd.github+json") -> tuple[bytes, str]:
    """GET with mirror fallback for GitHub URLs. Returns (body, final_url)."""
    last: Exception | None = None
    for candidate in api_url_candidates(url, cfg):
        req = urllib.request.Request(candidate, headers={
            "User-Agent": f"LarpCityLauncher/{APP_VERSION}",
            "Accept": accept,
        })
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read(), candidate
        except urllib.error.HTTPError as exc:
            last = exc
            if exc.code in (404, 410):
                break  # authoritative: repository / release really does not exist
        except Exception as exc:
            last = exc
    if last is not None:
        raise last
    raise RuntimeError("request-failed")


def http_get_json(url: str, cfg: dict | None = None, timeout: float = 30):
    body, _ = http_get_bytes(url, cfg, timeout)
    return json.loads(body.decode("utf-8"))


def http_get_text(url: str, cfg: dict | None = None, timeout: float = 30) -> str:
    body, _ = http_get_bytes(url, cfg, timeout, accept="*/*")
    return body.decode("utf-8", "replace")


_VERSION_RE = re.compile(r"(\d+(?:\.\d+)+(?:-[0-9A-Za-z]+(?:\.[0-9A-Za-z]+)*)?)")


def parse_version(text) -> tuple | None:
    """'v1.4-rc.2' / 'LarpCity v1.4-rc.2 - Windows' -> comparable key."""
    if not text:
        return None
    m = _VERSION_RE.search(str(text))
    if not m:
        return None
    main, _, pre = m.group(1).partition("-")
    nums = tuple(int(x) for x in main.split("."))
    pre_key = tuple((0, int(tok)) if tok.isdigit() else (1, tok.lower()) for tok in re.split(r"[.\-]", pre)) if pre else ()
    return nums, pre_key


def version_newer(latest, current) -> bool:
    """True when `latest` is a strictly newer version than `current`."""
    a, b = parse_version(latest), parse_version(current)
    if not a or not b:
        return False
    if a[0] != b[0]:
        return a[0] > b[0]
    if not a[1] and b[1]:
        return True
    if a[1] and not b[1]:
        return False
    return a[1] > b[1]


def detect_larp_runtime(root: Path | None) -> dict:
    """Read the installed LarpCity runtime version from <Larp>\\BUILD.txt."""
    info = {"installed": "", "raw": "", "channel": "", "commit": "", "buildFile": "", "found": False}
    if not root:
        return info
    try:
        build = Path(root) / "BUILD.txt"
        info["buildFile"] = str(build)
        if not build.is_file():
            return info
        text = build.read_text(encoding="utf-8", errors="replace")
    except Exception:
        return info
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    if not lines:
        return info
    first = lines[0]
    info["raw"] = first[:240]
    m = re.search(r"LarpCity\s+v?([0-9A-Za-z][0-9A-Za-z.\-]*)", first)
    if m:
        info["installed"] = m.group(1)
    if "test" in first.lower() or "[test]" in first.lower():
        info["channel"] = "test"
    elif "stable" in first.lower():
        info["channel"] = "stable"
    for ln in lines:
        cm = re.match(r"Commit:\s*([0-9a-fA-F]{6,40})", ln)
        if cm:
            info["commit"] = cm.group(1)
            break
    info["found"] = bool(info["installed"])
    return info


def latest_larp_release(cfg: dict | None = None) -> dict | None:
    """Latest FULL runtime release matching this GPU (same selection as the downloader)."""
    vendor_raw = (hardware_info().get("gpuVendor") or "").lower()
    vendor = "amd" if vendor_raw == "amd" else "intel" if vendor_raw == "intel" else "nvidia"
    api_url = larp_releases_url()
    releases = http_get_json(api_url, cfg)
    if not isinstance(releases, list):
        raise RuntimeError("release-api-bad-response")
    rel, asset, sums, pre = select_release_asset(releases, vendor)
    if not asset:
        return None
    name = str(asset.get("name") or "")
    tag = str(rel.get("tag_name") or "")
    ver = ""
    m = re.search(r"larp-(v?\d+(?:\.\d+)+(?:-[A-Za-z0-9]+(?:\.[A-Za-z0-9]+)*)?)-windows", name, re.I)
    if m:
        ver = m.group(1).lstrip("vV")
    if not ver:
        ver = tag.lstrip("vV")
    return {
        "release": rel, "asset": asset, "sums": sums, "prerelease": pre,
        "vendor": vendor, "tag": tag, "version": ver, "name": name,
        "size": int(asset.get("size") or 0), "publishedAt": str(rel.get("published_at") or ""),
        "title": str(rel.get("name") or tag),
    }


def proxied_url(url: str, cfg: dict) -> str:
    """Wrap a GitHub URL with the configured acceleration prefix (other hosts are left untouched)."""
    if not url:
        return url
    if not cfg.get("proxyEnabled"):
        return url
    if not _is_github_host(url):
        return url
    prefix = str(cfg.get("proxyPrefix") or "").strip()
    if not prefix or not re.match(r"^https?://", prefix):
        return url
    if "{url}" in prefix:
        return prefix.replace("{url}", url)
    return prefix.rstrip("/") + "/" + url


def select_release_asset(releases: list, vendor: str):
    """Pick the newest FULL Windows package matching the GPU vendor.

    vendor: 'nvidia' | 'amd' | 'intel'. Returns (release, asset, checksum_asset, is_prerelease).
    Prefers stable (non-prerelease) releases, falls back to the newest test build.
    """
    def pick_from(release):
        zips = [a for a in (release.get("assets") or []) if str(a.get("name", "")).lower().endswith(".zip")]

        def matches(name: str, kind: str) -> bool:
            n = name.lower()
            if "windows" not in n or "full" not in n or "update" in n or "linux" in n:
                return False
            if kind == "amd":
                return "amd" in n
            if kind == "intel":
                return "arc" in n
            return "amd" not in n and "arc" not in n

        for kind in ((vendor,) if vendor in ("amd", "intel") else ("nvidia",)):
            for a in zips:
                if matches(a["name"], kind):
                    return a
        for a in zips:  # last resort: any Windows FULL zip
            n = a["name"].lower()
            if "windows" in n and "full" in n and "linux" not in n:
                return a
        return None

    def sums_for(release):
        return [a for a in (release.get("assets") or []) if str(a.get("name", "")).upper() == "SHA256SUMS.TXT"]

    ordered = [r for r in releases if not r.get("draft")]
    for r in ordered:
        if r.get("prerelease"):
            continue
        asset = pick_from(r)
        if asset:
            return r, asset, sums_for(r), False
    for r in ordered:
        asset = pick_from(r)
        if asset:
            return r, asset, sums_for(r), True
    return None, None, [], False


class DownloadManager:
    """Background download + extract of the LarpCity FULL runtime package."""

    def __init__(self, get_cfg, get_dirs):
        self._get_cfg = get_cfg
        self._get_dirs = get_dirs
        self.on_done = None
        self.lock = threading.Lock()
        self.cancel_evt = threading.Event()
        self.seq = 0
        self.thread = None
        self._t0 = time.time()
        self.state = self._blank()

    def _blank(self, **kw) -> dict:
        s = {
            "id": self.seq, "busy": False, "phase": "idle", "asset": "", "url": "", "viaProxy": False,
            "received": 0, "total": 0, "percent": 0, "speed": 0, "speedSample": [], "message": "",
            "error": "", "target": "", "zip": "", "release": "", "vendor": "", "prerelease": False,
            "extractDone": 0, "extractTotal": 0, "doneAt": 0, "startedAt": 0,
        }
        s.update(kw)
        return s

    def snapshot(self) -> dict:
        with self.lock:
            s = dict(self.state)
            s.pop("speedSample", None)
            if s["busy"] and s["phase"] == "download" and s["speed"]:
                # decay the displayed speed when no fresh sample arrived yet
                pass
            return s

    def cancel(self) -> dict:
        with self.lock:
            if not self.state["busy"]:
                return {"ok": False, "error": "not-busy"}
            self.cancel_evt.set()
            return {"ok": True}

    def _set(self, **kw):
        with self.lock:
            self.state.update(kw)

    @staticmethod
    def resolve_target(cfg: dict) -> Path:
        configured = clean_dir(cfg.get("larpRoot", ""))
        if configured:
            return Path(configured)
        base = exe_dir()
        if base.name.lower() == "larp" or (base / "bin").is_dir() or (base / "series-s.cmd").is_file() or (base / "series-x.cmd").is_file():
            return base
        return base / "Larp"

    def start(self) -> dict:
        with self.lock:
            if self.state["busy"]:
                return {"ok": False, "error": "already-busy"}
            self.seq += 1
            self.cancel_evt = threading.Event()
            self.state = self._blank(id=self.seq, busy=True, phase="meta", message="meta", startedAt=int(time.time() * 1000))
        self.thread = threading.Thread(target=self._run, args=(self.seq, self.cancel_evt), daemon=True)
        self.thread.start()
        return {"ok": True, "id": self.seq}

    def _extract(self, zip_path: Path, target: Path, alive, sid: int):
        target.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(zip_path) as zf:
            infos = [i for i in zf.infolist() if not i.is_dir()]
            prefix = ""
            found = False
            for i in infos:
                n = i.filename.replace("\\", "/")
                low = n.lower()
                if low == "bin/larp.exe" or low.endswith("/bin/larp.exe"):
                    prefix = n[: low.rfind("bin/larp.exe")]
                    found = True
                    break
            if not found:
                raise RuntimeError("zip-missing-larp")
            members = [i for i in infos if i.filename.replace("\\", "/").startswith(prefix)] if prefix else infos
            total = sum(int(i.file_size) for i in members) or 1
            self._set(phase="extract", message="extract", received=0, total=total, percent=0, speed=0,
                      extractDone=0, extractTotal=total)
            target_res = target.resolve()
            done = 0
            last_push = time.time()
            for i in members:
                if not alive():
                    raise DownloadCancelled()
                n = i.filename.replace("\\", "/")
                rel = n[len(prefix):] if prefix else n
                rel = rel.lstrip("/")
                if not rel:
                    continue
                dest = (target_res / rel).resolve()
                if target_res not in dest.parents:
                    continue  # refuse path traversal
                dest.parent.mkdir(parents=True, exist_ok=True)
                with zf.open(i) as src, open(dest, "wb") as dst:
                    shutil.copyfileobj(src, dst, 1024 * 256)
                done += int(i.file_size)
                now = time.time()
                if now - last_push >= 0.15 or done >= total:
                    last_push = now
                    self._set(received=done, extractDone=done,
                              percent=min(100, int(done * 100 / total)))

    def _run(self, sid: int, cancel: threading.Event):
        dl_cfg = self._get_cfg()
        dirs = self._get_dirs()
        part: Path | None = None
        zpath: Path | None = None

        def alive() -> bool:
            return not cancel.is_set() and self.seq == sid

        try:
            dl_dir = Path(dirs["downloads"])
            dl_dir.mkdir(parents=True, exist_ok=True)

            vendor_raw = (hardware_info().get("gpuVendor") or "").lower()
            vendor = "amd" if vendor_raw == "amd" else "intel" if vendor_raw == "intel" else "nvidia"

            self._set(phase="meta", message="meta")
            api_url = larp_releases_url()
            releases = http_get_json(api_url, dl_cfg)
            if not isinstance(releases, list):
                raise RuntimeError("release-api-bad-response")
            rel, asset, sums, pre = select_release_asset(releases, vendor)
            if not asset:
                raise RuntimeError("no-matching-asset")
            name = str(asset["name"])
            tag = str(rel.get("tag_name") or "")
            asset_url = str(asset.get("browser_download_url") or f"{LARP_ORIGIN}/{RELEASE_REPO}/releases/download/{tag}/{name}")
            url = proxied_url(asset_url, dl_cfg)
            via_proxy = url != asset_url
            total = int(asset.get("size") or 0)

            self._set(phase="download", message="download", asset=name, url=url, viaProxy=via_proxy,
                      total=total, received=0, percent=0, speed=0, release=tag, vendor=vendor, prerelease=pre)

            part = dl_dir / (name + ".part")
            zpath = dl_dir / name
            if not alive():
                raise DownloadCancelled()

            req = urllib.request.Request(url, headers={"User-Agent": f"LarpCityLauncher/{APP_VERSION}"})
            hasher = hashlib.sha256()
            received = 0
            t_last = time.time()
            bytes_since = 0
            with urllib.request.urlopen(req, timeout=45) as resp, open(part, "wb") as fh:
                if not total:
                    cl = resp.headers.get("Content-Length")
                    if cl and str(cl).isdigit():
                        total = int(cl)
                        self._set(total=total)
                while True:
                    if not alive():
                        raise DownloadCancelled()
                    chunk = resp.read(1024 * 128)
                    if not chunk:
                        break
                    fh.write(chunk)
                    hasher.update(chunk)
                    received += len(chunk)
                    bytes_since += len(chunk)
                    now = time.time()
                    if now - t_last >= 0.25:
                        speed = bytes_since / (now - t_last)
                        t_last = now
                        bytes_since = 0
                        self._set(received=received, speed=int(speed),
                                  percent=min(100, int(received * 100 / total)) if total else 0)

            self._set(received=received, total=received if not total else total, speed=0,
                      percent=100 if total else 0)
            if zpath.exists():
                try:
                    zpath.unlink()
                except Exception:
                    pass
            os.replace(part, zpath)
            part = None

            if not alive():
                raise DownloadCancelled()

            # Optional SHA-256 verification when the release ships SHA256SUMS.txt
            if sums:
                try:
                    sums_url = str(sums[0].get("browser_download_url") or f"{LARP_ORIGIN}/{RELEASE_REPO}/releases/download/{tag}/{sums[0].get('name', 'SHA256SUMS.txt')}")
                    sums_url = proxied_url(sums_url, dl_cfg)
                    self._set(phase="verify", message="verify", speed=0)
                    req2 = urllib.request.Request(sums_url, headers={"User-Agent": f"LarpCityLauncher/{APP_VERSION}"})
                    txt = urllib.request.urlopen(req2, timeout=30).read().decode("utf-8", "replace")
                    expected = None
                    for line in txt.splitlines():
                        m = re.match(r"^\s*([0-9a-fA-F]{64})\s+\*?(.+?)\s*$", line)
                        if m and os.path.basename(m.group(2).strip()) == name:
                            expected = m.group(1).lower()
                            break
                    if expected and expected != hasher.hexdigest().lower():
                        raise RuntimeError("sha256-mismatch")
                except RuntimeError:
                    raise
                except Exception:
                    pass  # checksum is best-effort; never block a finished download on it

            target = self.resolve_target(dl_cfg)
            self._set(target=str(target))
            if not alive():
                raise DownloadCancelled()
            self._extract(zpath, target, alive, sid)
            if not alive():
                raise DownloadCancelled()

            if self.on_done is not None:
                try:
                    self.on_done(str(target), str(zpath))
                except Exception:
                    pass
            self._set(phase="done", message="done", busy=False, percent=100, speed=0,
                      doneAt=int(time.time() * 1000), zip=str(zpath))
        except DownloadCancelled:
            if part is not None:
                try:
                    part.unlink()
                except Exception:
                    pass
            self._set(busy=False, phase="cancelled", message="cancelled", speed=0)
        except urllib.error.HTTPError as exc:
            if part is not None:
                try:
                    part.unlink()
                except Exception:
                    pass
            self._set(busy=False, phase="error", message="error", speed=0, error=f"HTTP {exc.code}: {exc.reason}")
        except Exception as exc:
            if part is not None:
                try:
                    part.unlink()
                except Exception:
                    pass
            msg = str(exc) or exc.__class__.__name__
            self._set(busy=False, phase="error", message="error", speed=0, error=msg)


# ---------------------------------------------------------------------------
# JS API
# ---------------------------------------------------------------------------

class SelfUpdater:
    """Download a newer LarpCityLauncher.exe from GitHub Releases (via the mirror) and swap it in."""

    def __init__(self, get_cfg, get_dirs, on_relaunch=None):
        self._get_cfg = get_cfg
        self._get_dirs = get_dirs
        self.on_relaunch = on_relaunch
        self.lock = threading.Lock()
        self.cancel_evt = threading.Event()
        self.seq = 0
        self.thread = None
        self.state = self._blank()

    def _blank(self, **kw) -> dict:
        s = {
            "id": self.seq, "busy": False, "phase": "idle", "percent": 0, "received": 0, "total": 0,
            "speed": 0, "version": "", "asset": "", "url": "", "viaProxy": False,
            "message": "", "error": "", "target": "", "doneAt": 0,
        }
        s.update(kw)
        return s

    def snapshot(self) -> dict:
        with self.lock:
            return dict(self.state)

    def _set(self, **kw):
        with self.lock:
            self.state.update(kw)

    def start(self, repo: str) -> dict:
        with self.lock:
            if self.state["busy"]:
                return {"ok": False, "error": "already-busy"}
            self.seq += 1
            self.cancel_evt = threading.Event()
            self.state = self._blank(id=self.seq, busy=True, phase="meta", message="meta")
        self.thread = threading.Thread(target=self._run, args=(self.seq, self.cancel_evt, repo), daemon=True)
        self.thread.start()
        return {"ok": True, "id": self.seq}

    def cancel(self) -> dict:
        with self.lock:
            if not self.state["busy"]:
                return {"ok": False, "error": "not-busy"}
            self.cancel_evt.set()
            self.state["message"] = "cancelling"
        return {"ok": True}

    def _run(self, sid: int, cancel: threading.Event, repo: str):
        cfg = self._get_cfg()
        dirs = self._get_dirs()
        part: Path | None = None

        def alive() -> bool:
            return not cancel.is_set() and self.seq == sid

        try:
            repo = (repo or "").strip().strip("/") or SELF_UPDATE_REPO
            self._set(phase="meta", message="meta", error="")
            rel = http_get_json(f"{GITHUB_API}/repos/{repo}/releases/latest", cfg, timeout=25)
            if not isinstance(rel, dict):
                raise RuntimeError("update-api-bad-response")
            if rel.get("draft"):
                raise RuntimeError("release-is-draft")
            tag = str(rel.get("tag_name") or "")
            latest = tag.lstrip("vV") or str(rel.get("name") or "")
            assets = rel.get("assets") or []
            exes = [a for a in assets if str(a.get("name", "")).lower().endswith(".exe")]
            asset = next((a for a in exes if "larpcitylauncher" in str(a.get("name", "")).lower()), None) or (exes[0] if exes else None)
            if not asset:
                raise RuntimeError("no-update-asset")
            if not version_newer(latest, APP_VERSION):
                self._set(busy=False, phase="done", percent=100, message="already-latest", version=latest,
                          doneAt=int(time.time() * 1000))
                return

            name = str(asset.get("name"))
            tag_safe = re.sub(r"[^0-9A-Za-z._-]+", "_", latest or tag or "update")
            asset_url = str(asset.get("browser_download_url") or f"{GITHUB_WEB}/{repo}/releases/download/{tag}/{name}")
            if asset_url.startswith("https://github.com/"):
                asset_url = GITHUB_WEB + asset_url[len("https://github.com"):]
            url = proxied_url(asset_url, cfg)
            via_proxy = url != asset_url
            total = int(asset.get("size") or 0)
            expected = ""
            digest = str(asset.get("digest") or "")
            if digest.lower().startswith("sha256:"):
                expected = digest.split(":", 1)[1].strip().lower()

            self._set(phase="download", message="download", asset=name, url=url, viaProxy=via_proxy,
                      total=total, received=0, percent=0, speed=0, version=latest)
            out_dir = Path(dirs.get("downloads") or ".") / "updates"
            out_dir.mkdir(parents=True, exist_ok=True)
            dest = out_dir / f"LarpCityLauncher-{tag_safe}.exe"
            part = Path(str(dest) + ".part")

            req = urllib.request.Request(url, headers={"User-Agent": f"LarpCityLauncher/{APP_VERSION}"})
            hasher = hashlib.sha256()
            received = 0
            t_last = time.time()
            bytes_since = 0
            with urllib.request.urlopen(req, timeout=45) as resp, open(part, "wb") as fh:
                if not total:
                    cl = resp.headers.get("Content-Length")
                    if cl and str(cl).isdigit():
                        total = int(cl)
                        self._set(total=total)
                while True:
                    if not alive():
                        raise DownloadCancelled()
                    chunk = resp.read(1024 * 128)
                    if not chunk:
                        break
                    fh.write(chunk)
                    hasher.update(chunk)
                    received += len(chunk)
                    bytes_since += len(chunk)
                    now = time.time()
                    if now - t_last >= 0.25:
                        self._set(received=received, speed=int(bytes_since / (now - t_last)),
                                  percent=min(100, int(received * 100 / total)) if total else 0)
                        t_last = now
                        bytes_since = 0
            self._set(received=received, total=total or received, speed=0, percent=100)
            os.replace(part, dest)
            part = None
            if not alive():
                raise DownloadCancelled()

            if not expected:
                sum_asset = next((a for a in assets if str(a.get("name", "")).upper() in ("SHA256SUMS.TXT", "SHA256SUMS")), None)
                if sum_asset:
                    try:
                        sums_url = str(sum_asset.get("browser_download_url") or "")
                        if sums_url.startswith("https://github.com/"):
                            sums_url = GITHUB_WEB + sums_url[len("https://github.com"):]
                        txt = http_get_text(sums_url, cfg, timeout=25)
                        for line in txt.splitlines():
                            m = re.match(r"^\s*([0-9a-fA-F]{64})\s+\*?(.+?)\s*$", line)
                            if m and os.path.basename(m.group(2).strip()) in (name, dest.name):
                                expected = m.group(1).lower()
                                break
                    except Exception:
                        pass

            self._set(phase="verify", message="verify", speed=0)
            if expected and expected != hasher.hexdigest().lower():
                try:
                    dest.unlink()
                except OSError:
                    pass
                raise RuntimeError("sha256-mismatch")

            if not getattr(sys, "frozen", False):
                self._set(busy=False, phase="done", message="downloaded", target=str(dest),
                          doneAt=int(time.time() * 1000))
                return

            self._set(phase="apply", message="apply")
            exe = Path(sys.executable).resolve()
            old = exe.with_name(exe.stem + ".old" + exe.suffix)
            try:
                if old.exists():
                    old.unlink()
            except OSError:
                pass
            if old.exists():
                raise RuntimeError("cannot-replace-old")
            os.replace(exe, old)
            try:
                shutil.copy2(dest, exe)
            except Exception:
                try:
                    os.replace(old, exe)
                except OSError:
                    pass
                raise
            flags = (0x00000008 | 0x00000200) if os.name == "nt" else 0
            try:
                subprocess.Popen([str(exe)], cwd=str(exe.parent), close_fds=True, creationflags=flags)
            except Exception as exc:
                self._set(busy=False, phase="error", message="error", error=f"relaunch-failed: {exc}",
                          doneAt=int(time.time() * 1000))
                return
            self._set(busy=False, phase="done", message="updated", target=str(exe), doneAt=int(time.time() * 1000))
            cb = self.on_relaunch
            if cb is not None:
                threading.Timer(0.6, cb).start()
        except DownloadCancelled:
            if part is not None:
                try:
                    part.unlink()
                except OSError:
                    pass
            self._set(busy=False, phase="cancelled", message="cancelled", speed=0, doneAt=int(time.time() * 1000))
        except urllib.error.HTTPError as exc:
            if part is not None:
                try:
                    part.unlink()
                except OSError:
                    pass
            code = "repo-not-found" if exc.code == 404 else f"HTTP {exc.code}: {exc.reason}"
            self._set(busy=False, phase="error", message="error", error=code, speed=0, doneAt=int(time.time() * 1000))
        except Exception as exc:
            if part is not None:
                try:
                    part.unlink()
                except OSError:
                    pass
            msg = str(exc) or exc.__class__.__name__
            self._set(busy=False, phase="error", message="error", error=msg, speed=0, doneAt=int(time.time() * 1000))


class Api:
    def __init__(self):
        self.cfg = load_config()
        self.host = None
        self.cache_startup = resolve_cache_dirs(self.cfg)
        self.manager = LaunchManager(self._cfg_snapshot)
        self.dl = DownloadManager(self._cfg_snapshot, lambda: self.cache_startup)
        self.dl.on_done = self._on_runtime_extracted
        self.updater = SelfUpdater(self._cfg_snapshot, lambda: self.cache_startup, on_relaunch=self._relaunch_after_update)
        self._update_check: dict | None = None
        self._maximized = False
        self._lock = threading.Lock()
        self._cleanup_old_exe()

    def _cleanup_old_exe(self):
        """Remove the previous exe left behind by a self-update (best effort)."""
        if not getattr(sys, "frozen", False):
            return
        try:
            exe = Path(sys.executable).resolve()
            old = exe.with_name(exe.stem + ".old" + exe.suffix)
            if old.exists():
                old.unlink()
        except Exception:
            pass

    def _relaunch_after_update(self):
        try:
            if self.host is not None:
                self.host._allow_close = True
                self.host.close()
        except Exception:
            pass

    # -- self-update / version checks -------------------------------------

    def _self_update_info(self, cfg: dict, repo: str) -> dict:
        info = {"repo": repo, "current": APP_VERSION, "latest": "", "tag": "", "name": "",
                "publishedAt": "", "prerelease": False, "asset": "", "size": 0, "hasUpdate": False, "error": ""}
        try:
            rel = http_get_json(f"{GITHUB_API}/repos/{repo}/releases/latest", cfg, timeout=25)
            if not isinstance(rel, dict):
                info["error"] = "update-api-bad-response"
                return info
            tag = str(rel.get("tag_name") or "")
            info["tag"] = tag
            info["latest"] = tag.lstrip("vV") or str(rel.get("name") or "")
            info["name"] = str(rel.get("name") or tag)
            info["publishedAt"] = str(rel.get("published_at") or "")
            info["prerelease"] = bool(rel.get("prerelease"))
            exes = [a for a in (rel.get("assets") or []) if str(a.get("name", "")).lower().endswith(".exe")]
            asset = next((a for a in exes if "larpcitylauncher" in str(a.get("name", "")).lower()), None) or (exes[0] if exes else None)
            if not asset:
                info["error"] = "no-update-asset"
                return info
            info["asset"] = str(asset.get("name") or "")
            info["size"] = int(asset.get("size") or 0)
            info["hasUpdate"] = version_newer(info["latest"], APP_VERSION)
        except urllib.error.HTTPError as exc:
            info["error"] = "repo-not-found" if exc.code == 404 else f"HTTP {exc.code}: {exc.reason}"
        except Exception as exc:
            info["error"] = str(exc) or exc.__class__.__name__
        return info

    def _runtime_update_info(self, cfg: dict) -> dict:
        info = {"root": "", "installed": "", "installedRaw": "", "channel": "", "commit": "",
                "latest": "", "tag": "", "prerelease": False, "asset": "", "size": 0,
                "publishedAt": "", "hasUpdate": False, "error": ""}
        root = self._root(cfg)
        if str(root):
            info["root"] = str(root)
        detected = detect_larp_runtime(root if str(root) else None)
        info["installed"] = detected["installed"]
        info["installedRaw"] = detected["raw"]
        info["channel"] = detected["channel"]
        info["commit"] = detected["commit"]
        try:
            latest = latest_larp_release(cfg)
            if not latest:
                info["error"] = "no-matching-asset"
                return info
            info["latest"] = latest["version"]
            info["tag"] = latest["tag"]
            info["prerelease"] = latest["prerelease"]
            info["asset"] = latest["name"]
            info["size"] = latest["size"]
            info["publishedAt"] = latest["publishedAt"]
            info["hasUpdate"] = bool(info["installed"] and version_newer(latest["version"], info["installed"]))
        except urllib.error.HTTPError as exc:
            info["error"] = f"HTTP {exc.code}: {exc.reason}"
        except Exception as exc:
            info["error"] = str(exc) or exc.__class__.__name__
        return info

    def check_updates(self) -> dict:
        """Check for launcher self-updates and LarpCity runtime updates (metadata only)."""
        cfg = self._cfg_snapshot()
        repo = (str(cfg.get("updateRepo") or SELF_UPDATE_REPO)).strip().strip("/") or SELF_UPDATE_REPO
        res = {
            "ok": True,
            "checkedAt": int(time.time() * 1000),
            "current": APP_VERSION,
            "self": self._self_update_info(cfg, repo),
            "runtime": self._runtime_update_info(cfg),
        }
        self._update_check = res
        return res

    def get_update_check(self) -> dict | None:
        return self._update_check

    def start_self_update(self) -> dict:
        cfg = self._cfg_snapshot()
        if self.dl.snapshot().get("busy") or self.updater.snapshot().get("busy"):
            return {"ok": False, "error": "already-busy"}
        if self.manager.snapshot(0).get("running"):
            return {"ok": False, "error": "game-running"}
        repo = (str(cfg.get("updateRepo") or SELF_UPDATE_REPO)).strip().strip("/") or SELF_UPDATE_REPO
        return self.updater.start(repo)

    def get_update_status(self) -> dict:
        return self.updater.snapshot()

    def cancel_self_update(self) -> dict:
        return self.updater.cancel()

    # -- helpers ----------------------------------------------------------

    def _cfg_snapshot(self) -> dict:
        with self._lock:
            return json.loads(json.dumps(self.cfg))

    def _save(self):
        with self._lock:
            snapshot = json.loads(json.dumps(self.cfg))
        try:
            persist_config(snapshot)
        except Exception:
            pass

    @staticmethod
    def _root(cfg: dict) -> Path:
        raw = clean_dir(cfg.get("larpRoot", ""))
        return Path(raw) if raw else Path("")

    def _checks(self, cfg: dict) -> dict:
        root_raw = clean_dir(cfg.get("larpRoot", ""))
        game_raw = clean_dir(cfg.get("gameDir", ""))
        root = Path(root_raw) if root_raw else None
        game = Path(game_raw) if game_raw else None

        def is_file(p):
            try:
                return bool(p and p.is_file())
            except Exception:
                return False

        def is_dir(p):
            try:
                return bool(p and p.is_dir())
            except Exception:
                return False

        larp_exe = root.joinpath(*LARP_EXE_REL) if root else None
        game_exe = (game / GAME_EXE) if game else None
        return {
            "larpRootSet": bool(root_raw),
            "larpRootExists": is_dir(root),
            "larpExe": is_file(larp_exe),
            "gameDirSet": bool(game_raw),
            "gameDirExists": is_dir(game),
            "gameExe": is_file(game_exe),
            "shaderReplace": is_dir(root / "bin" / "shader-replace") if root else False,
            "dlss": is_dir(root / "bin" / "dlss") if root else False,
            "fsr": is_dir(root / "bin" / "fsr") if root else False,
            "d3d12": is_dir(root / "bin" / "D3D12") if root else False,
            "streamline": is_dir(root / "bin" / "streamline") if root else False,
            "controlsIni": is_file(root / "controls.ini") if root else False,
            "dataDir": is_dir(root / "data") if root else False,
            "logsDir": is_dir(root / "logs") if root else False,
            "modsDir": is_dir(root / "mods") if root else False,
            "gameDirTxt": is_file(root / "game-dir.txt") if root else False,
        }

    @staticmethod
    def _ready(checks: dict) -> bool:
        return bool(checks.get("larpExe") and checks.get("gameExe"))

    def _autodetect_larp_root(self) -> str:
        base = exe_dir()
        candidates = [
            base, base / "Larp", base / "larp", base.parent, base.parent / "Larp",
            Path.cwd(), Path.cwd() / "Larp",
        ]
        seen = set()
        for cand in candidates:
            try:
                key = str(cand).lower()
                if key in seen:
                    continue
                seen.add(key)
                if cand.joinpath(*LARP_EXE_REL).is_file():
                    return str(cand)
            except Exception:
                continue
        return ""

    def cache_info(self) -> dict:
        cfg = self._cfg_snapshot()
        startup = self.cache_startup
        desired = resolve_cache_dirs(cfg)
        env_override = startup.get("envOverride") or ""
        pending = (not env_override) and desired.get("webview") != startup.get("webview")
        return {
            "effective": startup["webview"],
            "dataRoot": startup["data_root"],
            "downloads": startup["downloads"],
            "source": startup["source"],
            "defaultPortable": startup["defaultPortable"],
            "legacy": startup["legacy"],
            "custom": clean_dir(cfg.get("cacheDir", "")),
            "desired": desired["webview"] if pending else startup["webview"],
            "desiredSource": desired["source"] if pending else startup["source"],
            "pendingRestart": pending,
            "envOverride": env_override,
        }

    def _on_runtime_extracted(self, target: str, zip_path: str):
        root = Path(target)
        with self._lock:
            self.cfg["larpRoot"] = str(root)
            if not clean_dir(self.cfg.get("gameDir", "")):
                detected = read_game_dir_txt(root)
                if detected and (Path(detected) / GAME_EXE).is_file():
                    self.cfg["gameDir"] = detected
            self._update_check = None
        self._save()

    def _payload(self, extra_checks=None) -> dict:
        cfg = self._cfg_snapshot()
        checks = self._checks(cfg)
        if extra_checks:
            checks.update(extra_checks)
        return {
            "config": cfg,
            "checks": checks,
            "ready": self._ready(checks),
            "hardware": hardware_info(),
            "configPath": str(CONFIG_PATH),
            "cache": self.cache_info(),
            "downloadTarget": str(DownloadManager.resolve_target(cfg)),
            "version": APP_VERSION,
            "appName": APP_NAME,
        }

    def _with_paths(self) -> dict:
        payload = self._payload()
        return {
            "ok": True,
            "config": payload["config"],
            "checks": payload["checks"],
            "ready": payload["ready"],
            "hardware": payload["hardware"],
            "cache": payload["cache"],
            "downloadTarget": payload["downloadTarget"],
        }

    def _apply_larp_root(self, value: str) -> dict:
        path = clean_dir(value)
        root = Path(path) if path else None
        if not root or not root.joinpath(*LARP_EXE_REL).is_file():
            return {"ok": False, "error": "larp-invalid", "path": path}
        with self._lock:
            self.cfg["larpRoot"] = str(root)
            if not clean_dir(self.cfg.get("gameDir", "")):
                detected = read_game_dir_txt(root)
                if detected and (Path(detected) / GAME_EXE).is_file():
                    self.cfg["gameDir"] = detected
        self._save()
        return {"ok": True, "path": str(root), **self._with_paths()}

    def _apply_game_dir(self, value: str) -> dict:
        raw = clean_dir(value)
        game = Path(raw) if raw else None
        if not game or not (game / GAME_EXE).is_file():
            return {"ok": False, "error": "game-invalid", "path": raw}
        with self._lock:
            self.cfg["gameDir"] = str(game)
            roots = []
            if clean_dir(self.cfg.get("larpRoot", "")):
                roots.append(Path(clean_dir(self.cfg["larpRoot"])))
            if roots:
                write_game_dir_txt(roots[0], str(game))
        self._save()
        return {"ok": True, "path": str(game), **self._with_paths()}

    def _apply_cache_dir(self, value: str) -> dict:
        path = clean_dir(value)
        if path:
            root = Path(path)
            if not _cache_root_writable(root):
                return {"ok": False, "error": "cache-invalid", "path": path}
            with self._lock:
                self.cfg["cacheDir"] = str(root)
        else:
            with self._lock:
                self.cfg["cacheDir"] = ""
        self._save()
        return {"ok": True, "path": clean_dir(self.cfg.get("cacheDir", "")), **self._with_paths()}

    # -- bootstrap / config ----------------------------------------------

    def bootstrap(self) -> dict:
        with self._lock:
            if not clean_dir(self.cfg.get("larpRoot", "")):
                found = self._autodetect_larp_root()
                if found:
                    self.cfg["larpRoot"] = found
            root_raw = clean_dir(self.cfg.get("larpRoot", ""))
            if root_raw and not clean_dir(self.cfg.get("gameDir", "")):
                detected = read_game_dir_txt(Path(root_raw))
                if detected and (Path(detected) / GAME_EXE).is_file():
                    self.cfg["gameDir"] = detected
            elif root_raw and clean_dir(self.cfg.get("gameDir", "")):
                # keep Larp\game-dir.txt in sync with the launcher state
                detected = read_game_dir_txt(Path(root_raw))
                if not detected:
                    write_game_dir_txt(Path(root_raw), clean_dir(self.cfg["gameDir"]))
        self._save()
        return self._payload()

    def save_config(self, patch: dict) -> dict:
        if not isinstance(patch, dict):
            return {"ok": False, "error": "bad-patch"}
        with self._lock:
            for k, v in patch.items():
                if k in DEFAULT_CONFIG and v is not None:
                    self.cfg[k] = v
        self._save()
        return {"ok": True, "config": self._cfg_snapshot(), "cache": self.cache_info()}

    # -- path pickers ------------------------------------------------------

    def pick_folder(self, kind: str) -> dict:
        if kind not in ("larp", "game", "cache"):
            return {"ok": False, "error": "bad-kind"}
        initial = ""
        with self._lock:
            if kind == "larp":
                initial = clean_dir(self.cfg.get("larpRoot", ""))
            elif kind == "game":
                initial = clean_dir(self.cfg.get("gameDir", ""))
            else:
                initial = clean_dir(self.cfg.get("cacheDir", "")) or self.cache_startup.get("dataRoot", "")
        try:
            if self.host is None:
                return {"ok": False, "error": "no-host"}
            result = self.host.choose_folder(initial or str(Path.home()))
        except Exception as exc:
            return {"ok": False, "error": f"dialog-failed: {exc}"}
        if not result:
            return {"ok": False, "error": "cancelled"}
        chosen = result[0] if isinstance(result, (list, tuple)) else str(result)
        if kind == "larp":
            return self._apply_larp_root(chosen)
        if kind == "cache":
            return self._apply_cache_dir(chosen)
        return self._apply_game_dir(chosen)

    def set_path(self, kind: str, value: str) -> dict:
        if kind == "larp":
            return self._apply_larp_root(value)
        if kind == "game":
            return self._apply_game_dir(value)
        if kind == "cache":
            return self._apply_cache_dir(value)
        return {"ok": False, "error": "bad-kind"}

    def clear_path(self, kind: str) -> dict:
        with self._lock:
            if kind == "larp":
                self.cfg["larpRoot"] = ""
            elif kind == "game":
                self.cfg["gameDir"] = ""
            elif kind == "cache":
                self.cfg["cacheDir"] = ""
            else:
                return {"ok": False, "error": "bad-kind"}
        self._save()
        return {"ok": True, **self._with_paths()}

    # -- auto-download of missing runtime files ----------------------------

    def start_runtime_download(self) -> dict:
        if self.manager.snapshot(0)["running"]:
            return {"ok": False, "error": "game-running"}
        return self.dl.start()

    def get_download_status(self) -> dict:
        return self.dl.snapshot()

    def cancel_download(self) -> dict:
        return self.dl.cancel()

    def restart_app(self) -> dict:
        if self.manager.snapshot(0)["running"] or self.dl.snapshot()["busy"]:
            return {"ok": False, "error": "busy"}
        try:
            if getattr(sys, "frozen", False):
                cmd = [sys.executable]
            else:
                cmd = [sys.executable, str(Path(__file__).resolve())]
            if "--debug" in sys.argv:
                cmd.append("--debug")
            flags = 0
            if os.name == "nt":
                flags = 0x00000008 | 0x00000200  # DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP
            subprocess.Popen(cmd, close_fds=True, creationflags=flags)
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

        def later():
            time.sleep(0.5)
            if self.host is not None:
                self.host._allow_close = True
                self.host.close()

        threading.Thread(target=later, daemon=True).start()
        return {"ok": True}

    # -- launching ---------------------------------------------------------

    def launch(self) -> dict:
        return self.manager.start()

    def stop(self) -> dict:
        return self.manager.stop()

    def get_status(self, since: int = 0) -> dict:
        return self.manager.snapshot(int(since or 0))

    # -- logs --------------------------------------------------------------

    def read_log(self) -> dict:
        cfg = self._cfg_snapshot()
        root = self._root(cfg)
        logs = root / "logs"
        candidates = []
        play_log = logs / "play.log"
        if play_log.is_file():
            candidates.append(play_log)
        try:
            launcher_logs = sorted(logs.glob("launcher-*.log"), key=lambda p: p.stat().st_mtime, reverse=True)
            if launcher_logs:
                candidates.append(launcher_logs[0])
        except Exception:
            pass
        for path in candidates:
            try:
                raw = path.read_bytes()
                text = decode_bytes(raw[-400_000:])
                lines = text.splitlines()[-500:]
                return {
                    "exists": True,
                    "path": str(path),
                    "mtime": int(path.stat().st_mtime * 1000),
                    "text": "\n".join(lines),
                }
            except Exception:
                continue
        return {"exists": False, "path": str(play_log), "mtime": 0, "text": ""}

    # -- backups -----------------------------------------------------------

    def _backup_dir(self) -> Path:
        cfg = self._cfg_snapshot()
        return self._root(cfg) / "backups"

    def list_backups(self) -> dict:
        bdir = self._backup_dir()
        items = []
        try:
            if bdir.is_dir():
                for p in sorted(bdir.glob("*.zip"), key=lambda x: x.stat().st_mtime, reverse=True):
                    st = p.stat()
                    items.append({"name": p.name, "size": st.st_size, "mtime": int(st.st_mtime * 1000)})
        except Exception:
            pass
        return {"dir": str(bdir), "items": items}

    def _data_scope(self, root: Path):
        """Yield (title_id, scope_dir) for data\\<title>\\saves and \\storage."""
        data = root / "data"
        out = []
        try:
            if not data.is_dir():
                return out
            for title in sorted(data.iterdir()):
                if not title.is_dir():
                    continue
                for name in ("saves", "storage"):
                    scope = title / name
                    if scope.is_dir():
                        out.append((title.name, name, scope))
        except Exception:
            pass
        return out

    def _make_backup(self, prefix: str = "saves-backup") -> dict:
        cfg = self._cfg_snapshot()
        root = self._root(cfg)
        scopes = self._data_scope(root)
        if not scopes:
            return {"ok": False, "error": "no-saves"}
        bdir = root / "backups"
        bdir.mkdir(parents=True, exist_ok=True)
        stamp = time.strftime("%Y%m%d-%H%M%S")
        target = bdir / f"{prefix}-{stamp}.zip"
        n = 1
        while target.exists():
            target = bdir / f"{prefix}-{stamp}-{n}.zip"
            n += 1
        files = 0
        tmp = target.with_suffix(".zip.part")
        with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zf:
            for title, name, scope in scopes:
                for dirpath, _dirs, filenames in os.walk(scope):
                    for fn in filenames:
                        full = Path(dirpath) / fn
                        rel = full.relative_to(scope)
                        arc = Path(title) / name / rel
                        try:
                            zf.write(full, arc.as_posix())
                            files += 1
                        except Exception:
                            continue
        os.replace(tmp, target)
        return {"ok": True, "name": target.name, "files": files, "size": target.stat().st_size}

    def create_backup(self) -> dict:
        if self.manager.snapshot(0)["running"]:
            return {"ok": False, "error": "game-running"}
        try:
            res = self._make_backup("saves-backup")
            if res.get("ok"):
                res["list"] = self.list_backups()
            return res
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def restore_backup(self, name: str) -> dict:
        if self.manager.snapshot(0)["running"]:
            return {"ok": False, "error": "game-running"}
        cfg = self._cfg_snapshot()
        root = self._root(cfg)
        bdir = root / "backups"
        safe_name = os.path.basename(name or "")
        src = bdir / safe_name
        if not safe_name or not src.is_file() or src.suffix.lower() != ".zip":
            return {"ok": False, "error": "backup-missing"}
        try:
            with zipfile.ZipFile(src) as zf:
                members = zf.namelist()
                tops = set()
                for m in members:
                    parts = Path(m).parts
                    if len(parts) >= 3 and parts[0] not in ("..", "/", "\\"):
                        tops.add(parts[0])
                if not tops:
                    return {"ok": False, "error": "backup-empty"}
                data = root / "data"
                # safety snapshot of what is there right now
                pre = self._make_backup("pre-restore")
                for title in tops:
                    for scope_name in ("saves", "storage"):
                        scope = (data / title / scope_name).resolve()
                        if data.resolve() not in scope.parents:
                            continue
                        if scope.exists():
                            shutil.rmtree(scope, ignore_errors=True)
                data_resolved = data.resolve()
                for m in members:
                    if m.endswith("/"):
                        continue
                    dest = (data / m).resolve()
                    if data_resolved not in dest.parents:
                        continue
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    with zf.open(m) as fsrc, open(dest, "wb") as fdst:
                        shutil.copyfileobj(fsrc, fdst)
            return {"ok": True, "name": safe_name, "preBackup": pre.get("name", ""), "list": self.list_backups()}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    # -- mods --------------------------------------------------------------

    def list_mods(self) -> dict:
        cfg = self._cfg_snapshot()
        root = self._root(cfg)
        mdir = root / "mods"
        items = []
        try:
            if mdir.is_dir():
                for p in sorted(mdir.iterdir(), key=lambda x: x.name.lower()):
                    if not p.is_file():
                        continue
                    raw_name = p.name
                    enabled = not raw_name.lower().endswith(".disabled")
                    display = raw_name[:-9] if not enabled else raw_name
                    st = p.stat()
                    items.append({
                        "file": raw_name,
                        "name": display,
                        "enabled": enabled,
                        "size": st.st_size,
                        "mtime": int(st.st_mtime * 1000),
                        "ext": Path(display).suffix.lower().lstrip("."),
                    })
        except Exception:
            pass
        return {"dir": str(mdir), "exists": mdir.is_dir(), "items": items}

    def toggle_mod(self, file: str) -> dict:
        cfg = self._cfg_snapshot()
        root = self._root(cfg)
        mdir = (root / "mods").resolve()
        safe = os.path.basename(file or "")
        src = (mdir / safe).resolve() if safe else None
        if not src or mdir not in src.parents or not src.is_file():
            return {"ok": False, "error": "mod-missing"}
        if safe.lower().endswith(".disabled"):
            dest = src.with_name(safe[:-9])
        else:
            dest = src.with_name(safe + ".disabled")
        if dest.exists():
            return {"ok": False, "error": "toggle-conflict"}
        try:
            os.replace(src, dest)
            return {"ok": True, "list": self.list_mods()}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    # -- tools -------------------------------------------------------------

    def run_tool(self, tool: str) -> dict:
        cfg = self._cfg_snapshot()
        root = self._root(cfg)
        larp_exe = root.joinpath(*LARP_EXE_REL)
        if not larp_exe.is_file():
            return {"ok": False, "code": -1, "output": "bin\\larp.exe not found", "durationMs": 0}
        base_env = os.environ.copy()
        for key in THREAD_ENV_CLEANUP:
            base_env.pop(key, None)
        base_env["LARP_ROOT"] = str(root)
        base_env.setdefault("LARP_DATA_DIR", str(root / "data"))

        if tool in ("nv-profile-1024", "nv-profile-2048"):
            mb = "1024" if tool.endswith("1024") else "2048"
            if is_admin():
                res = run_capture([str(larp_exe), "nv-profile", "--mb", mb], cwd=root, env=base_env)
                res["elevated"] = False
                return res
            ok = shell_run_as_admin(larp_exe, f"nv-profile --mb {mb}", root)
            return {
                "ok": ok,
                "code": 0 if ok else -1,
                "elevated": True,
                "output": ("UAC prompt shown: larp.exe nv-profile --mb " + mb + "\n"
                           "Approve it in Windows, then click \"nv-profile (status)\" to verify.") if ok
                          else "Could not start the elevated process.",
                "durationMs": 0,
            }

        mapping = {
            "config": ["config"],
            "nv-profile": ["nv-profile"],
            "zip-logs": ["zip-logs"],
            "startup-report": ["startup-report"],
        }
        if tool not in mapping:
            return {"ok": False, "code": -1, "output": f"unknown tool: {tool}", "durationMs": 0}
        res = run_capture([str(larp_exe)] + mapping[tool], cwd=root, env=base_env, timeout=90)
        if tool == "zip-logs":
            newest = LaunchManager._find_newest_zip(root / "logs")
            if newest:
                res["zip"] = newest
        return res

    # -- shell integration -------------------------------------------------

    def open_path(self, kind: str) -> dict:
        cfg = self._cfg_snapshot()
        root = self._root(cfg)
        game = Path(clean_dir(cfg.get("gameDir", ""))) if clean_dir(cfg.get("gameDir", "")) else None
        targets = {
            "larp": root,
            "logs": root / "logs",
            "data": root / "data",
            "mods": root / "mods",
            "bin": root / "bin",
            "backups": root / "backups",
            "game": game,
            "config": CONFIG_PATH.parent,
            "cache": Path(self.cache_startup["data_root"]),
            "downloads": Path(self.cache_startup["downloads"]),
        }
        target = targets.get(kind)
        if target is None:
            return {"ok": False, "error": "bad-kind"}
        target = Path(target)
        if kind in ("logs", "data", "mods", "backups"):
            if root and root.is_dir():
                try:
                    target.mkdir(parents=True, exist_ok=True)
                except Exception:
                    pass
        elif kind in ("cache", "downloads"):
            try:
                target.mkdir(parents=True, exist_ok=True)
            except Exception:
                pass
        if not target.exists():
            return {"ok": False, "error": "path-missing", "path": str(target)}
        try:
            os.startfile(str(target))
            return {"ok": True, "path": str(target)}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def open_url(self, url: str) -> dict:
        if not isinstance(url, str) or not re.match(r"^https?://", url):
            return {"ok": False, "error": "bad-url"}
        try:
            webbrowser.open(url)
            return {"ok": True}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def copy_text(self, text: str) -> dict:
        return {"ok": set_clipboard_text(str(text or ""))}

    def win_minimize(self) -> None:
        try:
            if self.host is not None:
                self.host.minimize()
        except Exception:
            pass

    def win_max(self) -> bool:
        try:
            if self.host is not None:
                self._maximized = bool(self.host.toggle_max())
        except Exception:
            pass
        return self._maximized

    def win_close(self) -> None:
        try:
            if self.host is not None:
                self.host.close()
        except Exception:
            pass

    def smoke_report(self, text: str = "") -> dict:
        """Used by `python app.py --smoke` to verify the end-to-end UI and API."""
        print("[smoke]", text, flush=True)
        out = os.environ.get("LARPCITY_SMOKE_OUT")
        if out:
            try:
                Path(out).write_text(text, encoding="utf-8")
            except Exception:
                pass
        if self.host is not None:
            try:
                self.host.finish_smoke()
            except Exception:
                pass
        return {"ok": True}


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

def main():
    from host import WebHost

    debug = "--debug" in sys.argv
    smoke = "--smoke" in sys.argv
    compat = "--compat-webview" in sys.argv or os.environ.get("LARPCITY_WEBVIEW_COMPAT") == "1"
    api = Api()
    res = resource_dir()
    host = WebHost(
        api=api,
        web_dir=res / "web",
        libs_dir=res / "libs" / "webview2",
        icon_path=res / "web" / "assets" / "larpcity.ico",
        user_data_dir=Path(api.cache_startup["webview"]),
        title=APP_NAME,
        width=1040,
        height=700,
        debug=debug,
        smoke=smoke,
        compat=compat,
    )
    api.host = host
    host.run()
    if smoke and not host._closing_for_smoke:
        print("[smoke] host exited without smoke report", flush=True)


if __name__ == "__main__":
    main()
