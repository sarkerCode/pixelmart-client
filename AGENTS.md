<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

---

# PixelMart — master workflow (appended at C1; canonical plan: `C:\Users\RuKu\.opencode\plan\pixelmart-master-plan.md`)

> The Next.js-16 block above must be preserved verbatim. Before writing any Next.js code, read the relevant guide in `node_modules/next/dist/docs/`.

## Session start (every session, both repos)

1. Read the master plan, this repo's `AGENTS.md` + `PROJECT_STATUS.md` + `ENV_SETUP.md`, then `git log --oneline -5` and `git status` in both repos.
2. State the current step, affected files, and required env vars **before** coding. If a secret is missing, stop that integration and ask the owner (§7 of the master plan) — never create/edit `.env*` (except `.env.example` names) and never ask the owner to paste secrets in chat.
3. Implement exactly **ONE** checkpoint. No next-step work, no unrelated refactors. **Never commit or push** — hand off with the exact commit message from the master plan and `Git committed: NO`, then STOP.

## Locked decisions (do not revisit without the owner)

- Two repos (`pixelmart-client` → Vercel project 1, `pixelmart-server` → Vercel project 2); the root `PixelMart/` folder is a local workspace only, never a repo.
- Vercel only; server = Express app exported from `api/index.ts`; private product files = Vercel Blob (free tier) via short-lived client tokens; ImgBB = server-side proxy only (never `NEXT_PUBLIC_…IMGBB…`).
- Auth = Better Auth inside Next.js (`app/api/auth/[...all]`, MongoDB adapter, JWT plugin); Express verifies JWT via JWKS from the client origin; `role`/`status` are `additionalFields` with `input:false` (default `buyer`/`active`).
- Font: Inter (primary) + Geist Mono (numbers/code).
- Design tokens, env-var table, and execution order: see `ARCHITECTURE.md`, `ENV_SETUP.md`, `DEVELOPMENT_ROADMAP.md` in this repo.

## Verification (before marking any step complete)

- Client: `npm run typecheck && npm run lint` (+ `npm run build` at C5/C12/C21/C30).
- Server: `npx tsc --noEmit && npm run build`.
- Never mark untested work complete.

## Handoff (end of every session)

Update `PROJECT_STATUS.md` (tick the step, files changed, tests + results, env needs, known issues, next step), keep roadmap copies in both repos identical, then report: completed step, files changed, dependencies added, test results, env required, issues, next step, exact commit message, `Git committed: NO`. STOP.
