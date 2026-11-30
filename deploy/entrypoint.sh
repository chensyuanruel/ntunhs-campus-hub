#!/bin/sh
set -eu
node scripts/private-env.mjs
npm run db:migrate
exec ./node_modules/.bin/next start --hostname 0.0.0.0 --port 3000
