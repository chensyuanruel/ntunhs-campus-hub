"""Mac operator: sign and publish a one-shot request. Never dispatch on setup."""
import argparse
import json
from pathlib import Path
import re
import subprocess
import tempfile
import time
from urllib.request import urlopen

from campus_restart import BRANCH, FILE, HERE, REPO, message, verify


def git(folder, *args):
    return subprocess.check_output(["git", *args], cwd=folder, text=True, timeout=45).strip()


def publish(config):
    folder = Path(config["feedCheckout"]).resolve(strict=True)
    if (git(folder, "remote", "get-url", "--push", "--all", "origin") != f"https://github.com/{REPO}.git"
            or git(folder, "remote", "get-url", "origin") != f"https://github.com/{REPO}.git"
            or git(folder, "branch", "--show-current") != BRANCH
            or git(folder, "status", "--porcelain")):
        raise ValueError("Require clean deployment-channel checkout with correct remote")
    git(folder, "pull", "--ff-only", "origin", BRANCH)
    if git(folder, "rev-parse", "HEAD") != git(folder, "rev-parse", "FETCH_HEAD"):
        raise ValueError("Unpublished channel changes require inspection")
    target = folder / FILE
    if target.parent.is_symlink() or target.is_symlink():
        raise ValueError("Unexpected channel path")
    node = config["node"]
    item = message()
    with tempfile.TemporaryDirectory() as name:
        payload, envelope = Path(name)/"request.json", Path(name)/"signed.json"
        payload.write_text(json.dumps(item), encoding="utf-8")
        subprocess.run([node, HERE/"release-envelope.mjs", "sign", payload,
                        config["privateKey"], envelope], check=True, timeout=10)
        signed = envelope.read_bytes()
        if verify(signed, node, HERE/"release-public.pem") != item:
            raise ValueError("Unexpected signing key")
        target.write_bytes(signed)
    git(folder, "add", "--", FILE)
    git(folder, "commit", "-m", "Request Campus Hub website restart " + item["id"], "--", FILE)
    git(folder, "push", "origin", "HEAD:refs/heads/" + BRANCH)
    print("GitHub accepted request", item["id"], git(folder, "rev-parse", "HEAD"), flush=True)
    return item["id"]


def check(origin, request_id):
    if not re.fullmatch(r"https://[a-z0-9-]+\.trycloudflare\.com", origin):
        raise ValueError("Expected a Quick Tunnel HTTPS origin")
    with urlopen(origin + "/api/version", timeout=8) as response:
        if response.headers.get("X-Campus-Restart") != request_id:
            return None
        data = json.load(response)
    if data.get("mode") != "production" or not re.fullmatch("[0-9a-f]{40}", data.get("sourceSha") or ""):
        return None
    with urlopen(origin + "/api/health", timeout=8) as response:
        if json.load(response).get("status") == "ok":
            return data["sourceSha"]
    return None


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", type=Path, required=True)
    parser.add_argument("--origin")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--restart", action="store_true")
    mode.add_argument("--check", metavar="REQUEST_ID")
    args = parser.parse_args()
    config = json.loads(args.config.read_text(encoding="utf-8"))
    origin = (args.origin or config.get("windowsOrigin") or "").rstrip("/")
    request_id = publish(config) if args.restart else args.check
    if not origin:
        raise SystemExit("No known Windows origin. Execution unverified. Check Windows origin.json.")
    deadline = time.monotonic() + 180
    while True:
        try:
            sha = check(origin, request_id)
            if sha:
                print("Verified restart", origin, sha)
                break
        except (OSError, ValueError):
            pass
        if time.monotonic() >= deadline:
            raise SystemExit("Restart unconfirmed. Check current origin and agent audit before retrying.")
        time.sleep(6)
