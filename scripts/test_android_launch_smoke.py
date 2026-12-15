"""Exercise the launch verifier with synthetic UI trees and in-memory ADB replies."""

import importlib.util
from pathlib import Path
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch
import xml.etree.ElementTree as ET


spec = importlib.util.spec_from_file_location(
    "android_launch_smoke", Path(__file__).with_name("android-launch-smoke.py")
)
smoke = importlib.util.module_from_spec(spec)
spec.loader.exec_module(smoke)


def hierarchy(*labels, package=smoke.PACKAGE):
    tree = ET.Element("hierarchy")
    parent = ET.SubElement(tree, "node", package=package)
    for index, label in enumerate(labels):
        key = "text" if index % 2 == 0 else "content-desc"
        ET.SubElement(parent, "node", {"package": package, key: label, "bounds": "[10,30][70,50]"})
    return tree


def markers(*labels, package=smoke.PACKAGE):
    return smoke.read_markers(hierarchy(*labels, package=package))


class StartupScreens(unittest.TestCase):
    def test_onboarding_without_accessible_skip_button(self):
        for labels in [("A quiet start",), ("Increase hours", "Increase minutes")]:
            with self.subTest(labels=labels):
                visible = markers(*labels)
                self.assertNotIn(smoke.SKIP, visible)
                self.assertTrue(smoke.is_setup(visible))
                self.assertFalse(smoke.is_rest(visible))

    def test_rest_matches_primary_and_compact_control_labels(self):
        for labels in [
            ("Repeat alarm", "Preview Morning Call"),
            ("Edit alarm schedule", "Wake time 07:00. Tap to edit."),
        ]:
            with self.subTest(labels=labels):
                visible = markers(*labels)
                self.assertTrue(smoke.is_rest(visible))
                self.assertFalse(smoke.is_setup(visible))

    def test_an_isolated_control_cannot_prove_a_screen_loaded(self):
        for label in ["Increase hours", "Repeat alarm", "Tap to edit", "Opening Yume"]:
            with self.subTest(label=label):
                visible = markers(label)
                self.assertFalse(smoke.is_setup(visible))
                self.assertFalse(smoke.is_rest(visible))

    def test_recovery_and_skip_controls_remain_distinguishable(self):
        recovery = markers(smoke.RESET)
        self.assertIn(smoke.RESET, recovery)
        self.assertFalse(smoke.is_rest(recovery))
        self.assertTrue(smoke.is_setup(markers(smoke.SKIP)))

    def test_overlays_cannot_impersonate_the_app(self):
        visible = markers("A quiet start", smoke.SKIP, smoke.REPEAT, smoke.PREVIEW,
                          smoke.RESET, package="com.android.systemui")
        self.assertFalse(visible)


class ProcessChecks(unittest.TestCase):
    def verify(self, current="1234", log=""):
        def adb(*args, **kwargs):
            if args == ("shell", "pidof", smoke.PACKAGE):
                return current
            if args[0] == "logcat":
                return log
            self.fail(f"Unexpected ADB request: {args}")

        smoke.verify_process(adb, "1234")

    def test_stable_process_ignores_another_package_crashing(self):
        self.verify(log="E/AndroidRuntime( 4321): FATAL EXCEPTION: main\n"
                        "E/AndroidRuntime( 4321): Process: com.example.other, PID: 4321")

    def test_a_restart_or_exit_fails_verification(self):
        for current in ["4321", ""]:
            with self.subTest(current=current), self.assertRaises(smoke.SmokeError):
                self.verify(current=current)

    def test_java_native_crashes_and_anrs_are_blocking(self):
        for line in [
            "E/AndroidRuntime( 1234): FATAL EXCEPTION: mqt_v_native",
            "F/libc    ( 1234): Fatal signal 11 (SIGSEGV)",
            f"F/DEBUG   ( 4321): pid: 1234, tid: 1234 >>> {smoke.PACKAGE} <<<",
            f"E/ActivityManager(  621): ANR in {smoke.PACKAGE}",
        ]:
            with self.subTest(line=line), self.assertRaises(smoke.SmokeError):
                self.verify(log=line)


class LaunchSequence(unittest.TestCase):
    def check(self, screens, *, native_views="", view_count=0, overlay=False, **expectations):
        self.actions = []
        self.dumps = []
        package = "com.android.systemui" if overlay else smoke.PACKAGE
        replies = iter(ET.tostring(hierarchy(*labels, package=package), encoding="unicode") for labels in screens)

        def adb(*args, **kwargs):
            if args == ("shell", "pidof", smoke.PACKAGE):
                return "1234"
            if args[0] == "logcat":
                return ""
            if args[:3] == ("shell", "uiautomator", "dump"):
                self.dumps.append(args)
                return "UI hierarchy dumped to " + smoke.DUMP
            if args == ("exec-out", "cat", smoke.DUMP):
                return next(replies)
            if args[:2] == ("shell", "input"):
                self.actions.append(args[2:])
                return ""
            if args == ("shell", "dumpsys", "window"):
                if overlay:
                    return "mCurrentFocus=Window{ com.android.systemui/.Dialog }"
                return f"mCurrentFocus=Window{{ {smoke.PACKAGE}/.MainActivity }}"
            if args == ("shell", "dumpsys", "gfxinfo", smoke.PACKAGE):
                return f"Total Views: {view_count}"
            if args == ("shell", "dumpsys", "activity", "activities"):
                return f"mResumedActivity: ActivityRecord{{ {smoke.PACKAGE}/.MainActivity }}"
            if args == ("shell", "dumpsys", "activity", "top"):
                return f"ACTIVITY {smoke.PACKAGE}/.MainActivity\n{native_views}"
            self.fail(f"Unexpected ADB request: {args}")

        clock = Mock()
        clock.monotonic.side_effect = [0, *range(1, len(screens) + 1), 100]
        with patch.object(smoke, "time", clock), patch("builtins.print"):
            return smoke.await_rest(adb, "1234", **expectations)

    def test_fresh_install_dismisses_setup_before_confirming_stable_rest(self):
        rest = (smoke.REPEAT, smoke.PREVIEW)
        for setup, action in [
            ((smoke.SKIP,), ("tap", "40", "40")),
            (("Increase hours", "Increase minutes"), ("keyevent", "KEYCODE_BACK")),
        ]:
            with self.subTest(setup=setup):
                self.assertTrue(self.check([setup, rest, rest], fresh=True))
                self.assertEqual(self.actions, [action])
                self.assertEqual(len(self.dumps), 3)

    def test_fresh_install_requires_onboarding_and_reopen_requires_saved_setup(self):
        rest = (smoke.REPEAT, smoke.PREVIEW)
        with self.assertRaises(smoke.SmokeError):
            self.check([rest, rest], fresh=True)
        with self.assertRaises(smoke.SmokeError):
            self.check([("A quiet start",)], reopen=True)

    def test_unlabeled_window_with_native_controls_is_inconclusive(self):
        self.assertIs(self.check([(), ()], native_views="ReactSwitch"), False)
        self.assertNotIn("--windows", self.dumps[0])
        self.assertIn("--windows", self.dumps[1])

    def test_runner_overlay_and_redacted_hierarchy_warn_without_claiming_ui_success(self):
        self.assertIs(self.check([()], overlay=True), False)
        self.assertIs(self.check([()], view_count=85), False)
        with self.assertRaises(smoke.SmokeError):
            self.check([()], view_count=8)

    def test_blank_hung_or_recovery_screens_do_not_qualify_for_fallback(self):
        for labels, views in [((), ""), ((smoke.LOADING,), "ReactSwitch"), ((smoke.RESET,), "ReactSwitch")]:
            with self.subTest(labels=labels), self.assertRaises(smoke.SmokeError):
                self.check([labels], native_views=views)


class EmulatorSelection(unittest.TestCase):
    def select(self, devices, *, qemu="1", hosted="github-hosted"):
        def reply(*args, **kwargs):
            if args == ("devices",):
                return "List of devices attached\n" + devices
            if args[:4] == ("-s", "emulator-5554", "shell", "getprop"):
                return "1" if args[-1] == "sys.boot_completed" else qemu
            self.fail(f"Unexpected ADB request: {args}")

        env = {"GITHUB_ACTIONS": "true", "YUME_RUNNER_ENVIRONMENT": hosted}
        with patch.object(smoke, "command", reply), patch.object(smoke, "os", SimpleNamespace(environ=env)), \
                patch.object(smoke, "sys", SimpleNamespace(platform="linux")):
            return smoke.select_emulator()

    def test_only_one_hosted_qemu_emulator_is_eligible(self):
        device = "emulator-5554\tdevice"
        self.assertTrue(callable(self.select(device)))
        for devices, options in [
            (device, {"hosted": "self-hosted"}),
            (device, {"qemu": "0"}),
            (device + "\nphysical123\tdevice", {}),
            ("physical123\tdevice", {}),
            ("emulator-5554\toffline", {}),
        ]:
            with self.subTest(devices=devices, options=options), self.assertRaises(smoke.SmokeError):
                self.select(devices, **options)


if __name__ == "__main__":
    unittest.main()
