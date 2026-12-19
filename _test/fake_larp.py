"""Test double that imitates LarpCity's larp.exe CLI for launcher self-tests.
Not shipped: built into _test/Larp/bin/larp.exe only.
"""
import os
import sys
import time
import zipfile
from pathlib import Path


def main():
    args = sys.argv[1:]
    root = Path(os.environ.get("LARP_ROOT", Path(__file__).resolve().parent.parent))
    logs = root / "logs"
    logs.mkdir(parents=True, exist_ok=True)

    if args and args[0] == "zip-logs":
        target = logs / f"larp-logs-{time.strftime('%Y%m%d-%H%M%S')}.zip"
        with zipfile.ZipFile(target, "w") as zf:
            for p in logs.glob("*.log"):
                zf.write(p, p.name)
        print(f"Bundled logs into {target}")
        return 0

    if args and args[0] == "config":
        print("data_dir = " + str(root / "data"))
        print("cache_dir = " + str(root / "cache"))
        print("game_dir = " + os.environ.get("LARP_GAME_DIR", ""))
        return 0

    if args and args[0] == "nv-profile":
        print("NVIDIA shader heap: current 1024 MiB (test double)")
        return 0

    if args and args[0] == "startup-report":
        print("startup-report: 0 runs recorded (test double)")
        return 0

    if args and args[0] == "run":
        game_exe = args[1] if len(args) > 1 else ""
        pdata = root / "data" / "7952987A"
        (pdata / "saves").mkdir(parents=True, exist_ok=True)
        (pdata / "storage").mkdir(parents=True, exist_ok=True)
        (pdata / "saves" / "slot1.sav").write_text("fake-save-v2", encoding="utf-8")
        (pdata / "storage" / "profile.dat").write_text("storage-v2", encoding="utf-8")

        keys = [
            "LARP_ROOT", "LARP_DATA_DIR", "LARP_DLSS_PATH", "LARP_FSR_PATH", "LARP_SHADER_REPLACE",
            "LARP_DISPLAY_MODE", "LARP_PRELOAD_THREADS", "LARP_CONTROLS", "LARP_PROMPTS",
            "LARP_MOUSE_CAMERA", "LARP_KEYBOARD_DRIVING", "LARP_VEHICLE_AUTO_CENTER", "LARP_DS_TRIGGERS",
            "LARP_CONTROLS_INI", "LARP_SAFE_MODE", "LARP_CACHE_DIR",
        ]
        lines = [
            f"fake-larp: run game={game_exe}",
            "fake-larp: argv=" + " ".join(args),
            "fake-larp: cwd=" + os.getcwd(),
        ]
        for k in keys:
            lines.append(f"fake-larp: env {k}={os.environ.get(k, '<unset>')}")
        lines.append("fake-larp: warning: this is a test double")
        lines.append("fake-larp: error: simulated exit code 3")
        for ln in lines:
            print(ln, flush=True)
            with open(logs / "play.log", "a", encoding="utf-8") as f:
                f.write(ln + "\n")
            time.sleep(0.04)
        return 3

    print("fake-larp: unknown command", args)
    return 2


if __name__ == "__main__":
    sys.exit(main())
