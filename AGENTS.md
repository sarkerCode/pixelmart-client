<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

---

# PixelMart — master workflow (appended at C1; canonical plan: `C:\Users\RuKu\.opencode\plan\pixelmart-master-plan.md`)

> The Next.js-16 block above must be preserved verbatim. Before writing any Next.js code, read the relevant guide in `node_modules/next/dist/docs/`.

## Session start (every session, both repos)

1. Read the master plan + betterment guide §0A/0B (`C:\Users\RuKu\.opencode\plan\pixelmart-betterment-guide.md`), this repo's `AGENTS.md` + `PROJECT_STATUS.md` + `ENV_SETUP.md`, then `git log --oneline -5` and `git status` in both repos.
2. State the current step, affected files, and required env vars **before** coding. If a secret is missing, stop that integration and ask the owner (§7 of the master plan) — never create/edit `.env*` (except `.env.example` names) and never ask the owner to paste secrets in chat.
3. Implement exactly **ONE** checkpoint. No next-step work, no unrelated refactors. **Never commit or push** — hand off with the exact commit message from the master plan and `Git committed: NO`, then STOP.

## Locked decisions (do not revisit without the owner)

- Two repos (`pixelmart-client` → Vercel project 1, `pixelmart-server` → Vercel project 2); the root `PixelMart/` folder is a local workspace only, never a repo.
- Vercel only; server = Express app exported from `api/index.ts`; private product files = Vercel Blob (free tier) via short-lived client tokens; ImgBB = server-side proxy only (never `NEXT_PUBLIC_…IMGBB…`).
- Auth = Better Auth inside Next.js (`app/api/auth/[...all]`, MongoDB adapter, JWT plugin); Express verifies JWT via JWKS from the client origin; `role`/`status` are `additionalFields` with `input:false` (default `buyer`/`active`).
- Font: Inter (primary) + Geist Mono (numbers/code).
- Design tokens, env-var table, and execution order: see `ARCHITECTURE.md`, `ENV_SETUP.md`, `DEVELOPMENT_ROADMAP.md` in this repo.

## Production safeguards — do not harm (added 2026-12-23; full rules: betterment guide §0B)

- Live: client `https://pixelmart-client-pro.vercel.app`, server `https://pixelmart-server-pro.vercel.app`, Vercel team **`ruku1`**. Before any `vercel` command confirm that context; **never** `vercel logout`/`login`/switch account, delete/recreate projects, or change domains/env vars/Node version (24.x) without the owner explicitly instructing it in that session.
- **Vercel Git links point at template repos** (`sarkerCode/pixelmart-client-pro` / `-server-pro`, vercel.com/new starters) — **never deploy/redeploy from the Vercel dashboard** (it would serve starter code over the live site). Source of truth is this repo + the local folder; never push to the template repos. Owner reconnect pending (guide D6).
- Prod deploys: CLI only from this repo root, only when the owner asks for a prod deploy in that session: `vercel deploy --prod` (remote build; **never** `--prebuilt`/local `vercel build` packaging on Windows — symlink EPERM). This folder is already linked (`.vercel/`); never re-link elsewhere. **Batch work locally and deploy once per batch, only when testing genuinely requires production — never deploy after every small step.**
- Never `vercel env pull` into the repo, never print/copy env values (names via `vercel env ls` only); keep `.vercelignore` (`.env*`, `.vercel`) intact. Prod probing is read-only GET/HEAD smoke only — no mutating calls or seed data in production.

## Verification (before marking any step complete)

- Client: `npm run typecheck && npm run lint` (+ `npm run build` at C5/C12/C21/C30).
- Server: `npx tsc --noEmit && npm run build`.
- Never mark untested work complete.

## Handoff (end of every session)

Update `PROJECT_STATUS.md` (tick the step, files changed, tests + results, env needs, known issues, next step), keep roadmap copies in both repos identical, then report: completed step, files changed, dependencies added, test results, env required, issues, next step, exact commit message, `Git committed: NO`. STOP.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
