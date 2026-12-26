"""All signatures, Git pushes and supervisor state are isolated test fixtures."""
import contextlib
import importlib.util
import io
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time
import unittest
from unittest.mock import Mock, patch

DEPLOY = Path(__file__).resolve().parents[1] / "deploy"
sys.path.insert(0, str(DEPLOY))
import campus_restart as restart

spec = importlib.util.spec_from_file_location("sender", DEPLOY / "request-restart.py")
sender = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sender)


class Restart(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        folder = tempfile.TemporaryDirectory()
        cls.addClassCleanup(folder.cleanup)
        cls.keys = Path(folder.name)
        cls.private = cls.keys / "test-private.pem"
        cls.js = cls.keys / "release-envelope.mjs"
        shutil.copyfile(DEPLOY / cls.js.name, cls.js)
        subprocess.run(["node", cls.js, "keygen", cls.private, cls.keys / "release-public.pem"], check=True)
        for module in (restart, sender):
            change = patch.object(module, "HERE", cls.keys)
            change.start()
            cls.addClassCleanup(change.stop)

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.current = dict(repo="same checkout", sha="a"*40)
        self.agent = Mock(root=self.root, node="node", current=self.current)
        self.item = restart.message()

    def signed(self, **changes):
        data, envelope = self.root/"data", self.root/"envelope"
        data.write_text(json.dumps({**self.item, **changes}))
        subprocess.run(["node", self.js, "sign", data, self.private, envelope], check=True)
        return envelope.read_bytes()

    def test_idle(self):
        self.assertFalse(restart.receive(self.agent, b'{"status":"idle"}\n'))
        self.agent.stop_app.assert_not_called()

    def test_once_even_after_supervisor_relaunch(self):
        request = self.signed()
        def start(release):
            self.assertEqual(self.agent.restart_id, self.item["id"])
            self.assertEqual(release, self.current)
            self.assertTrue((self.root/"last-restart.json").is_file())
        self.agent.start.side_effect = start
        self.assertTrue(restart.receive(self.agent, request))
        self.agent.stop_app.assert_called_once()
        self.assertEqual(self.agent.restart_id, "")
        new = Mock(root=self.root, node="node", current=self.current)
        self.assertFalse(restart.receive(new, request))
        self.assertFalse(restart.receive(new, self.signed(issued=self.item["issued"]-1, id="b"*32)))
        new.stop_app.assert_not_called()

    def test_expiry_and_future(self):
        now = int(time.time())
        for issued in (now - 600, now + 100):
            self.assertFalse(restart.receive(self.agent, self.signed(issued=issued)))
        self.agent.stop_app.assert_not_called()

    def test_wrong_scope_and_schema(self):
        for change in (dict(operation="deploy"), dict(cmd="anything"), dict(issued=True), dict(id="bad")):
            with self.assertRaises(ValueError):
                restart.receive(self.agent, self.signed(**change))
        self.agent.stop_app.assert_not_called()

    def test_invalid_envelopes(self):
        obj = json.loads(self.signed())
        obj["signature"] = "AAAA"
        with self.assertRaises(subprocess.CalledProcessError):
            restart.receive(self.agent, json.dumps(obj).encode())
        with self.assertRaises(ValueError):
            restart.receive(self.agent, b"x" * 4097)
        self.agent.stop_app.assert_not_called()

    def test_failure_consumed(self):
        request = self.signed()
        self.agent.start.side_effect = RuntimeError("offline")
        with self.assertRaises(RuntimeError):
            restart.receive(self.agent, request)
        self.assertFalse(restart.receive(self.agent, request))
        self.agent.stop_app.assert_called_once()
        self.assertEqual(self.agent.event.call_count, 1)

    def test_git_roundtrip(self):
        remote = self.root / "test.git"
        feed = self.root / "feed"
        git = sender.git
        git(self.root, "init", "--bare", "-b", restart.BRANCH, remote)
        git(self.root, "clone", remote, feed)
        git(feed, "config", "user.name", "Test")
        git(feed, "config", "user.email", "test@example.invalid")
        git(feed, "config", "commit.gpgsign", "false")
        (feed/"deploy").mkdir()
        (feed/restart.FILE).write_text('{"status":"idle"}')
        git(feed, "add", restart.FILE)
        git(feed, "commit", "-m", "idle")
        git(feed, "push", "-u", "origin", "HEAD")
        config = dict(feedCheckout=feed, node="node", privateKey=self.private)
        with self.assertRaises(ValueError):
            sender.publish(config)
        def local(folder, *args):
            if args[:2] == ("remote", "get-url"):
                return f"https://github.com/{restart.REPO}.git"
            return git(folder, *args)
        with patch.object(sender, "git", local), contextlib.redirect_stdout(io.StringIO()):
            request_id = sender.publish(config)
        content = git(remote, "show", "HEAD:" + restart.FILE).encode()
        with patch.object(restart, "urlopen", return_value=io.BytesIO(content)):
            self.assertTrue(restart.poll(self.agent))
        self.assertEqual(json.loads((self.root/"last-restart.json").read_text())["id"], request_id)

    def test_ack_requires_matching_nonce_and_health(self):
        origin = "https://example.trycloudflare.com"
        def response(token):
            page = io.BytesIO(json.dumps(dict(mode="production", sourceSha=self.current["sha"])).encode())
            page.headers = {"X-Campus-Restart": token}
            return page
        token = self.item["id"]
        with patch.object(sender, "urlopen", side_effect=[
            response("stale"), response(token), io.BytesIO(b'{"status":"down"}'),
            response(token), io.BytesIO(b'{"status":"ok"}')
        ]):
            self.assertIsNone(sender.check(origin, token))
            self.assertIsNone(sender.check(origin, token))
            self.assertEqual(sender.check(origin, token), self.current["sha"])
        with self.assertRaises(ValueError):
            sender.check("http://localhost", token)


if __name__ == "__main__":
    unittest.main()
