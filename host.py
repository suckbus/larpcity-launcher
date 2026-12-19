"""
Native Windows window host for LarpCity Launcher.

WinForms frameless window + WebView2 control + a small JSON message bridge that
exposes `window.pywebview.api` to the web UI (host-bridge.js).  We host WebView2
directly instead of using pywebview so that WebView2 initialization order is
under our control (EnsureCoreWebView2Async is called after the form is shown,
which is required by newer WebView2 runtimes).
"""

from __future__ import annotations

import ctypes
import json
import os
import sys
import threading
import time
import traceback
from pathlib import Path

_DN = None


def ensure_dotnet(libs_dir: Path):
    """Load pythonnet + WinForms + WebView2 assemblies from libs/webview2."""
    global _DN
    if _DN is not None:
        return _DN

    libs = str(libs_dir)
    for p in (libs,):
        try:
            os.add_dll_directory(p)
        except Exception:
            pass
    os.environ["PATH"] = libs + os.pathsep + os.environ.get("PATH", "")
    os.environ["WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"] = ""

    import clr  # type: ignore

    clr.AddReference("System.Windows.Forms")
    clr.AddReference("System.Drawing")
    clr.AddReference("System.Threading")
    clr.AddReference("System.Collections")
    clr.AddReference(os.path.join(libs, "Microsoft.Web.WebView2.Core.dll"))
    clr.AddReference(os.path.join(libs, "Microsoft.Web.WebView2.WinForms.dll"))

    import System.Windows.Forms as WinForms
    import System.Drawing as Drawing
    from System import Action, IntPtr, String, Uri
    from System.Drawing import Color, Icon, Point, Size
    from System.Threading import ApartmentState, Thread, ThreadStart
    from System.Threading.Tasks import Task, TaskScheduler
    from Microsoft.Web.WebView2.WinForms import CoreWebView2CreationProperties, WebView2

    _DN = {
        "WinForms": WinForms,
        "Drawing": Drawing,
        "Action": Action,
        "IntPtr": IntPtr,
        "String": String,
        "Uri": Uri,
        "Color": Color,
        "Icon": Icon,
        "Point": Point,
        "Size": Size,
        "ApartmentState": ApartmentState,
        "Thread": Thread,
        "ThreadStart": ThreadStart,
        "Task": Task,
        "TaskScheduler": TaskScheduler,
        "WebView2": WebView2,
        "CoreWebView2CreationProperties": CoreWebView2CreationProperties,
    }
    return _DN


class WebHost:
    def __init__(
        self,
        api,
        web_dir: Path,
        libs_dir: Path,
        icon_path: Path | None,
        user_data_dir: Path,
        title: str = "LarpCity Launcher",
        width: int = 1040,
        height: int = 700,
        debug: bool = False,
        smoke: bool = False,
        compat: bool = False,
    ):
        self.api = api
        self.web_dir = Path(web_dir)
        self.libs_dir = Path(libs_dir)
        self.icon_path = Path(icon_path) if icon_path else None
        self.user_data_dir = Path(user_data_dir)
        self.title = title
        self.width = width
        self.height = height
        self.debug = debug
        self.smoke = smoke
        self.compat = compat

        self.form = None
        self.wv = None
        self.core = None
        self.httpd = None
        self.port = 0
        self._allow_close = False
        self._closing_for_smoke = False
        self._icon_handles = []
        self._web_ready = threading.Event()
        self._t0 = time.time()

    # ------------------------------------------------------------------ utils

    def _log(self, *parts):
        line = "[" + f"{time.time() - self._t0:5.2f}s" + "][host] " + " ".join(str(p) for p in parts)
        print(line, flush=True)
        log_file = os.environ.get("LARPCITY_HOST_LOG")
        if log_file:
            try:
                with open(log_file, "a", encoding="utf-8") as fh:
                    fh.write(line + "\n")
            except Exception:
                pass

    def _ui(self, fn):
        """Run fn on the WinForms UI thread (fire and forget)."""
        if self.form is None:
            return
        try:
            if self.form.InvokeRequired:
                self.form.BeginInvoke(_DN["Action"](fn))
            else:
                fn()
        except Exception:
            pass

    def _ui_sync(self, fn):
        if self.form is None:
            return
        try:
            if self.form.InvokeRequired:
                self.form.Invoke(_DN["Action"](fn))
            else:
                fn()
        except Exception:
            pass

    def _post(self, payload: dict):
        text = json.dumps(payload, ensure_ascii=False)
        core = self.core
        if core is None:
            return

        def send():
            try:
                core.PostWebMessageAsJson(text)
            except Exception:
                pass

        self._ui(send)

    # ------------------------------------------------------------ HTTP server

    def _start_server(self):
        import functools
        from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

        web_dir = str(self.web_dir)
        debug_enabled = self.debug

        class Handler(SimpleHTTPRequestHandler):
            def log_message(self, fmt, *args):
                if debug_enabled:
                    try:
                        print("[http]", fmt % args, flush=True)
                    except Exception:
                        pass

            def end_headers(self):
                self.send_header("Cache-Control", "no-store")
                super().end_headers()

            def do_GET(self):
                # hide dev preview helpers and anything starting with _ from the server
                path = self.path.split("?", 1)[0]
                if "/_preview" in path:
                    self.send_error(404)
                    return
                super().do_GET()

        handler = functools.partial(Handler, directory=web_dir)
        self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        self.port = self.httpd.server_address[1]
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        self._log("local server on port", self.port)

    # -------------------------------------------------------- public (Api) hooks

    def choose_folder(self, initial: str = ""):
        """Show a folder picker on the UI thread. Returns [path] or None."""
        WF = _DN["WinForms"]
        result = {}

        def pick():
            try:
                dlg = WF.FolderBrowserDialog()
                dlg.Description = "Select folder"
                dlg.ShowNewFolderButton = False
                try:
                    if initial and os.path.isdir(initial):
                        dlg.SelectedPath = initial
                except Exception:
                    pass
                if dlg.ShowDialog(self.form) == WF.DialogResult.OK:
                    result["path"] = dlg.SelectedPath
            except Exception as exc:
                result["error"] = str(exc)

        self._ui_sync(pick)
        if "error" in result:
            raise RuntimeError(result["error"])
        if "path" in result:
            return [result["path"]]
        return None

    def minimize(self):
        WF = _DN["WinForms"]
        self._ui(lambda: setattr(self.form, "WindowState", WF.FormWindowState.Minimized))

    def toggle_max(self) -> bool:
        WF = _DN["WinForms"]
        state = {"max": False}

        def do():
            try:
                if self.form.WindowState == WF.FormWindowState.Maximized:
                    self.form.WindowState = WF.FormWindowState.Normal
                    state["max"] = False
                else:
                    try:
                        self.form.MaximizedBounds = WF.Screen.FromControl(self.form).WorkingArea
                    except Exception:
                        pass
                    self.form.WindowState = WF.FormWindowState.Maximized
                    state["max"] = True
            except Exception as exc:
                self._log("toggle_max error:", exc)

        self._ui_sync(do)
        return state["max"]

    def close(self):
        self._allow_close = True
        self._ui(lambda: self.form.Close())

    def finish_smoke(self):
        if not self.smoke:
            return
        self._closing_for_smoke = True

        def later():
            time.sleep(0.35)
            self._allow_close = True
            self._ui(lambda: self.form.Close())

        threading.Thread(target=later, daemon=True).start()

    # ------------------------------------------------------------------- drag

    def _begin_drag(self):
        try:
            hwnd = int(self.form.Handle.ToInt64())
            ctypes.windll.user32.ReleaseCapture()
            ctypes.windll.user32.SendMessageW(hwnd, 0x00A1, 2, 0)  # WM_NCLBUTTONDOWN / HTCAPTION
        except Exception as exc:
            self._log("drag error:", exc)

    # ------------------------------------------------------------- JS messages

    def _on_message(self, sender, args):
        try:
            raw = args.WebMessageAsJson
            msg = json.loads(raw) if isinstance(raw, str) else raw
            if not isinstance(msg, dict):
                return
            method = msg.get("method")
            if method == "_drag":
                self._begin_drag()
                return
            threading.Thread(target=self._handle_call, args=(msg,), daemon=True).start()
        except Exception as exc:
            self._log("message error:", exc)

    def _handle_call(self, msg: dict):
        mid = msg.get("id")
        method = str(msg.get("method") or "")
        args = msg.get("args") or []
        if not isinstance(args, list):
            args = [args]
        try:
            if not method or method.startswith("_") or not hasattr(self.api, method):
                raise RuntimeError(f"unknown api method: {method}")
            fn = getattr(self.api, method)
            if not callable(fn):
                raise RuntimeError(f"api method is not callable: {method}")
            result = fn(*args)
            self._post({"type": "result", "id": mid, "ok": True, "result": result})
        except Exception as exc:
            self._log("api error:", method, repr(exc))
            self._post({"type": "result", "id": mid, "ok": False, "error": str(exc)})

    # ------------------------------------------------------------- WebView2

    # ------------------------------------------------------------------- icons

    def _apply_native_icons(self):
        """Push icons straight into the window (WM_SETICON) so the taskbar /
        Alt-Tab always has valid ICON_SMALL + ICON_BIG handles, independent of
        WinForms' own icon plumbing for borderless forms."""
        try:
            user32 = ctypes.windll.user32
            hwnd = int(self.form.Handle.ToInt64())
            path = str(self.icon_path) if (self.icon_path and self.icon_path.is_file()) else ""
            try:
                dpi = int(user32.GetDpiForWindow(hwnd)) or 96
            except Exception:
                dpi = 96

            def metric(idx: int, fallback: int) -> int:
                try:
                    v = int(user32.GetSystemMetricsForDpi(idx, dpi))
                    if v > 0:
                        return v
                except Exception:
                    pass
                try:
                    v = int(user32.GetSystemMetrics(idx))
                    if v > 0:
                        return v
                except Exception:
                    pass
                return fallback

            small_px = metric(49, 16)   # SM_CXSMICON
            large_px = metric(11, 32)   # SM_CXICON
            user32.LoadImageW.restype = ctypes.c_void_p
            user32.LoadImageW.argtypes = [ctypes.c_void_p, ctypes.c_wchar_p, ctypes.c_uint, ctypes.c_int, ctypes.c_int, ctypes.c_uint]
            shell32 = ctypes.windll.shell32
            shell32.ExtractIconExW.restype = ctypes.c_uint
            shell32.ExtractIconExW.argtypes = [ctypes.c_wchar_p, ctypes.c_int,
                                               ctypes.POINTER(ctypes.c_void_p), ctypes.POINTER(ctypes.c_void_p), ctypes.c_uint]

            handles = []
            for slot, (kind, px) in enumerate(((0, max(16, small_px)), (1, max(32, large_px)))):
                hicon = 0
                if path:
                    hicon = int(user32.LoadImageW(None, path, 1, px, px, 0x10) or 0)  # IMAGE_ICON, LR_LOADFROMFILE
                if not hicon:
                    # fallback: shell-extract the icon embedded in this executable
                    large_arr = (ctypes.c_void_p * 1)()
                    small_arr = (ctypes.c_void_p * 1)()
                    try:
                        n = shell32.ExtractIconExW(sys.executable, 0, large_arr, small_arr, 1)
                        if n:
                            hicon = int((large_arr[0] if kind == 1 else small_arr[0]) or 0)
                    except Exception:
                        hicon = 0
                if hicon:
                    user32.SendMessageW(hwnd, 0x0080, slot, hicon)  # WM_SETICON
                    handles.append(hicon)
            self._icon_handles = handles  # keep alive for the lifetime of the window
            if not handles:
                self._log("icon warn: no native icon handle could be applied")
        except Exception as exc:
            self._log("native icon warn:", exc)

    def _on_shown(self, sender, args):
        self._log("window shown; applying icons and initializing WebView2")
        self._apply_native_icons()
        try:
            self.wv.EnsureCoreWebView2Async(None)
        except Exception as exc:
            self._log("EnsureCoreWebView2Async failed:", exc)

    def _on_init(self, sender, args):
        if not args.IsSuccess:
            self._log("WebView2 init failed:", args.InitializationException)
            if not self.smoke:
                try:
                    WF = _DN["WinForms"]
                    WF.MessageBox.Show(
                        "WebView2 初始化失败，请确认已安装 Microsoft Edge WebView2 Runtime。\n\n"
                        + str(args.InitializationException),
                        "LarpCity Launcher",
                        WF.MessageBoxButtons.OK,
                        WF.MessageBoxIcon.Error,
                    )
                except Exception:
                    pass
            else:
                print("[smoke] WebView2 init failed:", args.InitializationException, flush=True)
            self._allow_close = True
            self._ui(lambda: self.form.Close())
            return

        self._log("WebView2 ready")
        core = self.wv.CoreWebView2
        self.core = core
        try:
            s = core.Settings
            s.AreBrowserAcceleratorKeysEnabled = self.debug
            s.AreDefaultContextMenusEnabled = self.debug
            s.AreDevToolsEnabled = self.debug
            s.IsStatusBarEnabled = False
            s.IsZoomControlEnabled = False
            s.IsSwipeNavigationEnabled = False
            s.IsBuiltInErrorPageEnabled = True
        except Exception as exc:
            self._log("settings warn:", exc)
        core.WebMessageReceived += self._on_message
        core.NavigationCompleted += self._on_nav
        url = f"http://127.0.0.1:{self.port}/index.html"
        if self.smoke:
            url += "?smoke=1"
        core.Navigate(url)

    def _on_nav(self, sender, args):
        if not args.IsSuccess:
            self._log("navigation failed:", args.WebErrorStatus)
            return
        self._log("page loaded")
        self._web_ready.set()
        try:
            self.wv.Focus()
        except Exception:
            pass

    # ------------------------------------------------------------ UI thread

    def _make_form(self):
        WF = _DN["WinForms"]
        host = self

        class MainForm(WF.Form):
            def WndProc(self, m):
                try:
                    if m.Msg == 0x0084 and host.form is not None and self.WindowState == WF.FormWindowState.Normal:
                        pos = int(m.LParam.ToInt64())
                        x = pos & 0xFFFF
                        y = (pos >> 16) & 0xFFFF
                        if x >= 0x8000:
                            x -= 0x10000
                        if y >= 0x8000:
                            y -= 0x10000
                        pt = self.PointToClient(_DN["Point"](x, y))
                        w = self.ClientSize.Width
                        h = self.ClientSize.Height
                        b = 6
                        left = pt.X < b
                        right = pt.X >= w - b
                        top = pt.Y < b
                        bottom = pt.Y >= h - b
                        if left or right or top or bottom:
                            code = 1
                            if left and top:
                                code = 13
                            elif right and top:
                                code = 14
                            elif left and bottom:
                                code = 16
                            elif right and bottom:
                                code = 17
                            elif left:
                                code = 10
                            elif right:
                                code = 11
                            elif top:
                                code = 12
                            elif bottom:
                                code = 15
                            m.Result = _DN["IntPtr"](code)
                            return
                except Exception:
                    pass
                WF.Form.WndProc(self, m)

        return MainForm()

    def _ui_main(self):
        WF = _DN["WinForms"]
        try:
            try:
                WF.Application.EnableVisualStyles()
                WF.Application.SetCompatibleTextRenderingDefault(False)
            except Exception:
                pass

            form = self._make_form()
            self.form = form
            form.Text = self.title
            form.FormBorderStyle = WF.FormBorderStyle(0)  # FormBorderStyle.None
            form.StartPosition = WF.FormStartPosition.CenterScreen
            form.ClientSize = _DN["Size"](self.width, self.height)
            form.MinimumSize = _DN["Size"](880, 600)
            form.BackColor = _DN["Color"].FromArgb(12, 11, 10)
            form.KeyPreview = False
            try:
                if self.icon_path and self.icon_path.is_file():
                    form.Icon = _DN["Icon"](str(self.icon_path))
            except Exception as exc:
                self._log("icon warn:", exc)

            def on_closing(sender, e):
                try:
                    if not self._allow_close and self.api.manager.snapshot(0)["running"]:
                        e.Cancel = True
                        self.minimize()
                        self._post({"type": "event", "name": "notice_key", "detail": "n_close_running"})
                except Exception:
                    pass

            form.FormClosing += on_closing

            wv = _DN["WebView2"]()
            self.wv = wv
            props = _DN["CoreWebView2CreationProperties"]()
            try:
                self.user_data_dir.mkdir(parents=True, exist_ok=True)
            except Exception:
                pass
            props.UserDataFolder = str(self.user_data_dir)
            # Trim WebView2's background footprint: no background networking /
            # update services / extensions, one renderer and a small V8 heap.
            # The UI is local and tiny, so these features are pure overhead.
            extra_args = (
                "--disable-background-networking --disable-component-update --disable-sync "
                "--no-first-run --disable-default-apps --disable-extensions "
                "--renderer-process-limit=1 --js-flags=--max-old-space-size=32 "
                "--disable-features=ElasticOverscroll,Translate,AutofillServerCommunication,"
                "OptimizationHints,MediaRouter,InterestFeedContentSuggestions"
            )
            if self.compat:
                # For VMs / nested-sandbox environments where the WebView2 GPU or
                # Chromium sandbox process cannot start (navigation aborts).
                extra_args += " --disable-gpu --no-sandbox"
            env_extra = os.environ.get("LARPCITY_WV2_EXTRA", "").strip()
            if env_extra:
                extra_args += " " + env_extra
            props.AdditionalBrowserArguments = extra_args
            wv.CreationProperties = props
            wv.Dock = WF.DockStyle.Fill
            form.Controls.Add(wv)
            wv.CoreWebView2InitializationCompleted += self._on_init
            form.Shown += self._on_shown
            form.Activated += lambda s, e: None

            self._log("starting message loop")
            WF.Application.Run(form)
            self._log("window closed")
        except Exception as exc:
            self._log("UI thread crashed:", repr(exc))
            traceback.print_exc()
        finally:
            self._allow_close = True

    def run(self):
        ensure_dotnet(self.libs_dir)
        self._start_server()
        th = _DN["Thread"](_DN["ThreadStart"](self._ui_main))
        th.SetApartmentState(_DN["ApartmentState"].STA)
        th.Start()
        while th.IsAlive:
            th.Join(400)
        if self.httpd is not None:
            try:
                self.httpd.shutdown()
            except Exception:
                pass
