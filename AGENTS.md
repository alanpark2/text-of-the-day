<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Apps Script

The lunch text script is in `apps-script/` and is pushed with clasp to script `179lvnOV0LZlqDzSi53XE9AzMc9Za2K40-vzrB1F5f2BV9bQTwpvW4X3n`. It reads spreadsheet `1ZCqAVDprxSWNnJGzHRjzAf6wW4gQNVS-mQ6kBO-g7eo`.

After any change, run `npm run script:push` before finishing. That uploads `apps-script/` with `clasp push --force`. Do not commit `.clasprc.json`. If a web app deployment already exists, redeploy it so the phone runs the new code: `npx clasp deployments` to find the id, then `npx clasp deploy -i <deploymentId> -d "Update lunch text"`.
