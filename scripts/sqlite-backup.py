"""Consistent SQLite backup or verification. Never overwrite a prior snapshot."""
import argparse
import json
from datetime import datetime, timezone
from campus_backup import snapshot

parser = argparse.ArgumentParser()
parser.add_argument('--database',default='prisma/dev.db')
parser.add_argument('--output')
parser.add_argument('--verify',action='store_true')
args = parser.parse_args()
output = args.output or datetime.now(timezone.utc).strftime('.codex-backups/database-%Y%m%d-%H%M%S.db')
print(json.dumps(snapshot(args.database, None if args.verify else output),ensure_ascii=False))
