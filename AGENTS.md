<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## C2 project control

- Start with `docs/HANDOFF.md`, `docs/PROJECT_STATE.md`, and `git status --short`.
- Synchronize base-repository pull requests, including external Fork PRs; branches alone never establish collaborator progress. Use `node scripts/apcc-sync.mjs` and inspect coverage errors.
- Bind all review, test, approval, and deployment evidence to exact Head and Base SHAs. Missing, stale, or failed checks are not a pass.
- Preserve user changes, collaborator history, and the existing framework, database, authentication, and deployment audience.
- Follow `docs/C2_AUTONOMY_POLICY.md`; auth, major schema, CI/CD permissions, Secrets, security dependencies, and production strategy changes require owner approval.
- Never force-push, modify a collaborator Fork, disable safety checks, or expose the unauthenticated localhost APCC adapter.
- APCC is a separate owner-private application. No continuous AI runtime, unattended CI, auto-merge, or remote staging may be claimed until actually configured and verified.
- Update handoff, blockers, and the exact-source verification record at the end of work.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Owner-approved Windows auto-update
- Read docs/WINDOWS_AUTO_UPDATE.md. Mac source DB remains frozen.
- For a reviewed LOW update, push the exact source, then use deploy/publish-release.py to rerun gates and publish a signed exact-SHA pointer; never treat a generic push as deployment approval.
- Signing private key is owner-local and ignored; never expose it or send it to Windows.
- Windows installation and actual end-to-end release must be verified before claiming automation is enabled. Sensitive changes remain blocked by C2.
- For owner-requested Windows website restarts read docs/WINDOWS_RESTART.md. Never start the frozen Mac site. Preserve the existing Quick Tunnel. Verify the request ID, HTTPS health and exact running SHA before reporting success.
