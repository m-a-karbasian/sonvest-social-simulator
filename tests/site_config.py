"""Standalone simulator browser-test settings."""
import os
import sys
import shutil
from pathlib import Path
sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "tests" / "output"

def simulator_url():
    """Standalone simulator address: SIM_HOST/SIM_PORT from the environment or simulator.env (default http://localhost:8081)."""
    values = {}
    env_file = ROOT / "simulator.env"
    if env_file.is_file():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, value = line.split("=", 1)
                values[key.strip()] = value.strip().strip("'\"")
    values.update({k: v for k, v in os.environ.items() if k.startswith("SIM_") and v})
    return f"http://{values.get('SIM_HOST') or 'localhost'}:{values.get('SIM_PORT') or '8081'}"


def browser():
    """Chromium-based browser for headless checks: BROWSER_PATH, else Edge or Chrome in their usual places."""
    candidates = [os.environ.get("BROWSER_PATH"), shutil.which("msedge"), shutil.which("chrome"),
                  shutil.which("google-chrome"), shutil.which("chromium")]
    for base in (os.environ.get("ProgramFiles(x86)"), os.environ.get("ProgramFiles"), os.environ.get("LOCALAPPDATA")):
        if base:
            candidates += [Path(base) / "Microsoft/Edge/Application/msedge.exe", Path(base) / "Google/Chrome/Application/chrome.exe"]
    candidates.append("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
    for c in candidates:
        if c and Path(c).is_file():
            return str(c)
    raise SystemExit("No Edge/Chrome found. Set BROWSER_PATH to a Chromium-based browser executable.")
