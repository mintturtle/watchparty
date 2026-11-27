"""Exercise the landing forced-command receiver without SSH or a production root."""
import io
import os
from pathlib import Path
import subprocess
import tarfile
import tempfile
import unittest


RECEIVER = Path(__file__).resolve().parents[1] / "ci-receive.py"
FIRST = "1" * 40
SECOND = "2" * 40
MARKUP = '<meta name="application-name" content="Watchparty Landing" />'


def archive(files):
    output = io.BytesIO()
    with tarfile.open(fileobj=output, mode="w:gz") as tar:
        for name, text in files.items():
            data = text.encode()
            entry = tarfile.TarInfo(name)
            entry.size = len(data)
            tar.addfile(entry, io.BytesIO(data))
    return output.getvalue()


class LandingRelease(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.root = Path(self.directory.name)
        self.site = self.root / "landing"
        self.current = self.site / "current"
        self.files = {"index.html": MARKUP, "assets/index-hash.js": "first"}

    def run_receiver(self, mode, revision, files=None, *, success=True, service="landing"):
        result = subprocess.run(
            ["python3", str(RECEIVER), service, str(self.root)],
            env={**os.environ, "SSH_ORIGINAL_COMMAND": f"{mode} {revision}"},
            input=archive(self.files if files is None else files),
            capture_output=True,
        )
        self.assertEqual(result.returncode == 0, success, result.stderr.decode())

    def test_check_publish_retry_and_rollback(self):
        self.run_receiver("check", FIRST)
        self.assertFalse(self.current.exists())
        self.assertFalse((self.site / "releases" / FIRST).exists())
        self.run_receiver("deploy", FIRST)
        self.assertEqual(self.current.readlink(), Path("releases") / FIRST)
        self.run_receiver("deploy", FIRST)
        changed = {**self.files, "assets/index-hash.js": "second"}
        self.run_receiver("deploy", FIRST, changed, success=False)
        self.assertEqual((self.current / "assets/index-hash.js").read_text(), "first")
        self.run_receiver("deploy", SECOND, changed)
        self.assertEqual((self.current / "assets/index-hash.js").read_text(), "second")
        self.run_receiver("rollback", "f" * 40, {}, success=False)
        self.assertEqual(self.current.readlink(), Path("releases") / SECOND)
        self.run_receiver("rollback", FIRST, {})
        self.assertEqual((self.current / "assets/index-hash.js").read_text(), "first")

    def test_localized_landing_and_discovery_files(self):
        files = {**self.files, "index.html": '<meta name="watchparty-site" content="landing">',
                 "fa/index.html": "Persian", "robots.txt": "Allow: /",
                 "sitemap.xml": "<urlset/>", "watchparty-icon.png": "icon"}
        self.run_receiver("deploy", FIRST, files)
        self.assertEqual((self.current / "fa/index.html").read_text(), "Persian")

    def test_wrong_payload_or_service_cannot_switch_landing(self):
        self.run_receiver("deploy", FIRST)
        for files in ({"index.html": MARKUP}, {**self.files, "index.html": "Product"},
                      {**self.files, "downloads/latest.apk": "APK"}):
            self.run_receiver("deploy", SECOND, files, success=False)
        for service in ("web", "backend"):
            self.run_receiver("rollback", SECOND, success=False, service=service)
        self.assertEqual(self.current.readlink(), Path("releases") / FIRST)


if __name__ == "__main__":
    unittest.main()
