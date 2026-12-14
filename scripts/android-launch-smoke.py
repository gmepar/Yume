"""Exercise a standalone Yume APK on a disposable GitHub Actions emulator."""

import argparse
import os
from pathlib import Path
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET


PACKAGE = "com.gmepar.yume"
SKIP = "Skip setup"
REPEAT = "Repeat alarm"
PREVIEW = "Preview Morning Call"
RESET = "Reset Local State & Reload"
DUMP = "/data/local/tmp/yume-launch.xml"


class SmokeError(RuntimeError):
    pass


def command(*args, timeout=15, optional=False):
    try:
        result = subprocess.run(
            ["adb", *args], capture_output=True, encoding="utf-8", errors="replace", timeout=timeout
        )
    except subprocess.TimeoutExpired:
        raise SmokeError(f"ADB {args[-1]} timed out after {timeout}s") from None
    if result.returncode and not optional:
        # Never print the accessibility tree or arbitrary device output.
        reason = re.search(r"INSTALL_FAILED_[A-Z_]+", result.stdout + result.stderr)
        raise SmokeError(f"ADB failed running {args[2] if args[0] == '-s' else args[0]} "
                         f"({reason[0] if reason else result.returncode})")
    return result.stdout.strip()


def select_emulator():
    env = os.environ
    hosted = env.get("YUME_RUNNER_ENVIRONMENT", env.get("RUNNER_ENVIRONMENT"))
    if sys.platform != "linux" or env.get("GITHUB_ACTIONS") != "true" or hosted != "github-hosted":
        raise SmokeError("This destructive smoke test requires a GitHub-hosted Linux runner.")
    devices = [line.split() for line in command("devices").splitlines()[1:] if line.strip()]
    if len(devices) != 1 or not re.fullmatch(r"emulator-\d+", devices[0][0]) or devices[0][1:] != ["device"]:
        raise SmokeError("Expected exactly one online Android emulator and no other devices.")
    serial = devices[0][0]

    def adb(*args, **kwargs):
        return command("-s", serial, *args, **kwargs)

    if not any(adb("shell", "getprop", name) == "1" for name in ("ro.boot.qemu", "ro.kernel.qemu")):
        raise SmokeError("Refusing to use a non-QEMU target.")
    if adb("shell", "getprop", "sys.boot_completed") != "1":
        raise SmokeError("The emulator has not completed boot.")
    return adb


def crash_log(adb, pid):
    # Limit diagnostics to Yume's process and any crash dumper naming that process.
    output = adb("logcat", "-d", "-v", "brief", "-b", "main", "-b", "system", "-b", "crash",
                 "AndroidRuntime:E", "ReactNativeJS:E", "ReactNative:E", "libc:F", "DEBUG:F",
                 "ActivityManager:E", "*:S")
    lines = []
    pids = {pid} if pid else set()
    for line in output.splitlines():
        match = re.match(r"^[A-Z]/([^()]+)\(\s*(\d+)\): (.*)", line)
        if not match:
            continue
        tag, origin, message = match.groups()
        lines.append((tag.strip(), origin, message))
        if f"Process: {PACKAGE}," in message or f">>> {PACKAGE} <<<" in message:
            pids.add(origin)
            victim = re.search(r"\bpid: (\d+)", message, re.I)
            if victim:
                pids.add(victim[1])
    return [f"{tag}: {message}" for tag, origin, message in lines
            if origin in pids or f"ANR in {PACKAGE}" in message]


def report(adb, pid):
    try:
        lines = crash_log(adb, pid)
    except SmokeError as error:
        print(f"Unable to read diagnostics ({error})", flush=True)
        return
    if not lines:
        print("No Yume crash entries in logcat.", flush=True)
    for line in lines[:100]:
        line = re.sub(r"https?://\S+|[\w-]{50,}|Bearer\s+\S+", "[redacted]", line, flags=re.I)
        print(f"  | {line[:1000]}", flush=True)


def screen(adb):
    result = adb("shell", "uiautomator", "dump", DUMP, timeout=18)
    if "dumped to" not in result.lower():
        raise SmokeError("Android could not collect a fresh UI hierarchy.")
    tree = ET.fromstring(adb("exec-out", "cat", DUMP))
    visible = {}
    for node in tree.iter("node"):
        if node.get("package") != PACKAGE:
            continue
        label = " ".join((node.get("text", ""), node.get("content-desc", ""))).casefold()
        for marker in (SKIP, REPEAT, PREVIEW, RESET):
            if marker.casefold() in label:
                visible[marker] = node
    return visible


def skip_setup(adb, node):
    bounds = re.fullmatch(r"\[(\d+),(\d+)\]\[(\d+),(\d+)\]", node.get("bounds", ""))
    if not bounds:
        raise SmokeError("Skip setup was missing its tap target.")
    left, top, right, bottom = map(int, bounds.groups())
    adb("shell", "input", "tap", str((left + right) // 2), str((top + bottom) // 2))


def await_rest(adb, pid, *, fresh=False, reopen=False):
    deadline = time.monotonic() + 75
    skipped = scrolled = False
    stable = taps = 0
    last = "waiting for Yume"
    while time.monotonic() < deadline:
        time.sleep(1)
        if adb("shell", "pidof", PACKAGE, optional=True) != pid:
            raise SmokeError("Yume exited or restarted during launch.")
        try:
            visible = screen(adb)
        except (SmokeError, ET.ParseError):
            last = "UI hierarchy unavailable"
            continue
        last = ", ".join(visible) or "no expected Yume controls"
        if RESET in visible:
            raise SmokeError("Yume displayed its startup recovery screen.")
        if SKIP in visible:
            if reopen:
                raise SmokeError("Onboarding returned after completing setup.")
            if taps >= 3:
                raise SmokeError("Skip setup did not dismiss onboarding.")
            skip_setup(adb, visible[SKIP])
            taps += 1
            skipped = True
            stable = 0
            print("Tapped Skip setup.", flush=True)
            continue
        if REPEAT in visible and PREVIEW not in visible and not scrolled:
            # The preview can fall just below the fold on a compact emulator.
            sizes = re.findall(r"(\d+)x(\d+)", adb("shell", "wm", "size"))
            if sizes:
                width, height = map(int, sizes[-1])
                x = str(width // 2)
                adb("shell", "input", "swipe", x, str(height * 7 // 10), x, str(height // 2), "350")
            scrolled = True
        if REPEAT in visible and PREVIEW in visible and (not fresh or skipped):
            stable += 1
            if stable >= 2:
                if adb("shell", "pidof", PACKAGE, optional=True) != pid:
                    raise SmokeError("Yume died after drawing Rest.")
                lines = crash_log(adb, pid)
                if any(re.search(r"FATAL EXCEPTION|Fatal signal|ANR in |>>> " + re.escape(PACKAGE), line)
                       for line in lines):
                    raise SmokeError("Logcat recorded a Yume crash or ANR.")
                print("Verified Rest with Repeat alarm and Preview Morning Call.", flush=True)
                return
        else:
            stable = 0
    expected = SKIP if fresh and not skipped else "stable Rest"
    raise SmokeError(f"Timed out waiting for {expected}. Last UI markers: {last}.")


def launch(adb, name, **expectations):
    print(f"Launching {name}", flush=True)
    adb("shell", "am", "force-stop", PACKAGE)
    adb("shell", "input", "keyevent", "KEYCODE_WAKEUP")
    adb("shell", "wm", "dismiss-keyguard")
    adb("logcat", "-c")
    pid = ""
    try:
        result = adb("shell", "am", "start", "-W", "-n", PACKAGE + "/.MainActivity",
                     "-a", "android.intent.action.MAIN", "-c", "android.intent.category.LAUNCHER", timeout=45)
        if "Error:" in result or "Status: ok" not in result:
            raise SmokeError("MainActivity did not start successfully.")
        pid = adb("shell", "pidof", PACKAGE, optional=True)
        if not pid:
            raise SmokeError("The Yume process exited before startup completed.")
        await_rest(adb, pid, **expectations)
    except SmokeError:
        time.sleep(1)
        report(adb, pid)
        raise


def install(adb, path):
    if not path.is_file():
        raise SmokeError("Missing APK file.")
    result = adb("install", "-r", str(path.resolve()), timeout=180)
    if "Success" not in result:
        raise SmokeError("APK installation failed.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("apk", type=Path)
    parser.add_argument("--baseline", type=Path)
    args = parser.parse_args()
    adb = select_emulator()
    if args.baseline:
        try:
            install(adb, args.baseline)
            launch(adb, "previous release for comparison")
            print("The baseline crash did not reproduce on this emulator.", flush=True)
        except SmokeError as error:
            print(f"Baseline diagnostic failed ({error}). Continuing with the candidate.", flush=True)
            adb("shell", "am", "force-stop", PACKAGE)
            adb("shell", "input", "keyevent", "KEYCODE_BACK", optional=True)

    install(adb, args.apk)
    launch(adb, "release candidate")
    launch(adb, "cold restart with saved setup", reopen=True)
    if adb("shell", "pm", "clear", PACKAGE, timeout=30) != "Success":
        raise SmokeError("Could not clear the test app for a clean launch.")
    launch(adb, "fresh install", fresh=True)
    print("Android release launch smoke test passed.", flush=True)


if __name__ == "__main__":
    try:
        main()
    except (SmokeError, OSError) as failure:
        sys.exit(f"Android launch smoke test failed: {failure}")
