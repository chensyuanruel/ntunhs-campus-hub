"""Local test keys and throwaway databases only."""
import importlib.util
import json
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/"scripts"))
from campus_backup import snapshot

spec=importlib.util.spec_from_file_location("publisher",root/"deploy/publish-release.py")
publisher=importlib.util.module_from_spec(spec)
spec.loader.exec_module(publisher)

class ReleaseSafety(unittest.TestCase):
    def test_sign(self):
        with tempfile.TemporaryDirectory() as d:
            folder=Path(d)
            node=publisher.trusted_node(shutil.which("node"))
            with self.assertRaises(ValueError):
                publisher.trusted_node(sys.executable)
            (folder/"deploy").mkdir()
            envelope=folder/"deploy/release-channel.json"
            script=root/"deploy/release-envelope.mjs"
            key=folder/"private.pem"
            public=folder/"public.pem"
            payload=folder/"item"
            payload.write_text('{"status":"offline-test"}')
            subprocess.run([node,script,"keygen",key,public],check=True)
            publisher.sign_release(node,payload,key,folder)
            verified=subprocess.check_output([node,script,"verify",envelope,public])
            self.assertEqual(json.loads(verified),{"status":"offline-test"})

    def test_backup(self):
        with tempfile.TemporaryDirectory() as d:
            source=Path(d)/"source.db"
            copy=Path(d)/"copy.db"
            conn=sqlite3.connect(source)
            conn.execute('CREATE TABLE sample (id INTEGER PRIMARY KEY)')
            conn.execute('INSERT INTO sample VALUES (1)')
            conn.commit()
            conn.close()
            self.assertTrue(snapshot(source,copy)["verified"])
            self.assertEqual(snapshot(copy),snapshot(source))
            with self.assertRaises(FileExistsError):
                snapshot(source,copy)
            self.assertEqual(snapshot(copy)["rows"],1)

if __name__=="__main__":
    unittest.main()
