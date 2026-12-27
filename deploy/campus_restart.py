"""One signed, short-lived operation. No shell commands or paths from GitHub."""
import json
import os
import re
import subprocess
import time
import uuid
from pathlib import Path
from urllib.request import Request, urlopen

REPO = "chensyuanruel/ntunhs-campus-hub"
BRANCH = "codex/deployment-channel"
FILE = "deploy/restart.json"
URL = f"https://raw.githubusercontent.com/{REPO}/{BRANCH}/{FILE}"
SCOPE = f"{REPO}/windows/website/restart/v1"
LIMIT = 4096
LIFETIME = 600
HERE = Path(__file__).resolve().parent


def message():
    return {"operation": SCOPE, "id": uuid.uuid4().hex, "issued": int(time.time())}


def verify(envelope, node, key):
    if not 0 < len(envelope) <= LIMIT:
        raise ValueError("Invalid envelope length")
    data = subprocess.run(
        [node, HERE / "release-envelope.mjs", "verify", "-", key],
        input=envelope, capture_output=True, timeout=10, check=True,
    ).stdout
    item = json.loads(data)
    if (not isinstance(item, dict) or set(item) != {"operation", "id", "issued"}
            or item["operation"] != SCOPE or type(item["issued"]) is not int
            or not isinstance(item["id"], str) or not re.fullmatch("[a-f0-9]{32}", item["id"])):
        raise ValueError("Invalid restart request")
    return item


def receive(agent, envelope):
    if envelope.strip() == b'{"status":"idle"}':
        return False
    request = verify(envelope, agent.node, HERE / "release-public.pem")
    now = int(time.time())
    issued = request["issued"]
    if not 0 <= now - issued < LIFETIME:
        return False
    # The supervisor owns the process lock. Consume before stopping even if
    # the log, site or machine later fails. Never reuse an old request.
    ledger = agent.root / "last-restart.json"
    if ledger.exists():
        last = json.loads(ledger.read_text(encoding="utf-8"))
        if issued <= last["issued"] or last["id"] == request["id"]:
            return False
    tmp = ledger.with_suffix(".tmp")
    record = dict(request, sha=agent.current["sha"])
    with tmp.open("w", encoding="utf-8") as out:
        json.dump(record, out)
        out.flush()
        os.fsync(out.fileno())
    tmp.replace(ledger)
    agent.event("RestartAccepted", **record)
    agent.stop_app()
    agent.restart_id = request["id"]
    try:
        agent.app = agent.start(agent.current)
    finally:
        agent.restart_id = ""  # A later launch must not reuse this acknowledgement.
    # start checks the existing version locally and through the same tunnel.
    agent.event("RestartVerified", **record)
    return True


def poll(agent):
    req = Request(URL + "?minute=" + str(int(time.time() // 60)),
                  headers={"Cache-Control": "no-cache", "User-Agent": "CampusHubRestart"})
    with urlopen(req, timeout=10) as response:
        content = response.read(LIMIT + 1)
    return receive(agent, content)
