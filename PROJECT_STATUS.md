# PixelMart Client — PROJECT_STATUS

Last updated: 2026-12-20 (S5 session sync). Canonical plan: `C:\Users\RuKu\.opencode\plan\pixelmart-master-plan.md`. Read this file + `pixelmart-server/PROJECT_STATUS.md` at every session start.

## Last completed

- **S5** (server) — `feat(server): add marketplace models and indexes` (`aac6b09` in `pixelmart-server`: User mirror/Category/Product/Order/Payment/Review/SellerApplication + plan indexes created & verified on Atlas). See server `PROJECT_STATUS.md`.
- **S4** (server) — `feat(server): add middleware and central error handling` (`95867dc` in `pixelmart-server`: CORS allowlist from `CLIENT_URL`, Helmet, secret-free logging, Stripe raw-body reservation, central error/404 JSON; 16/16 live HTTP checks passed).
- **S3** (server) — `feat(server): connect mongodb via mongoose` (`e7f62e7` in `pixelmart-server`: `globalThis`-cached connection, graceful shutdown, DB-aware health; verified live against Atlas).
- **S2** (server) — `chore(server): add env config and validation` (`1953978` in `pixelmart-server`: central typed env via dotenv, fail-fast validation, secrets never logged; owner `MONGODB_URI` gate resolved in gitignored server `.env`).
- **C2** — `feat(client): establish brand design system and ui primitives` (`adbfee9`: Plan-3 tokens, Inter, 11 new shadcn primitives, design-system dependencies).
- **S1** (server) — `chore(server): initialize express typescript backend` (`47e7342` in `pixelmart-server`: Express+TS strict skeleton, `GET /api/health` verified 200, dev/build/start scripts, `.gitignore`). See server `PROJECT_STATUS.md`.
- **C1** — `docs(client): add handoff docs env template and status tracker` (`17d3c30` in this repo; server mirror `6f24707`).
- Before C1: only the pre-existing `941c0c7 feat: initial commit` (Next.js 16.5.1 App Router, React 19.3.1, TS strict, Tailwind 4, shadcn/ui Base UI, only `button.tsx` + `theme-provider.tsx`, Geist Sans/Mono fonts).

## Next checkpoint

- **C3** — `feat(client): add public and dashboard app shells` (per master-plan execution order `… → S5 → C3 → C4 → C5 → …`): role-aware public Navbar/Footer, dashboard layout shell, static About/Contact/Privacy/Terms pages. Auth/session wiring itself arrives at C4/C5/C8 — C3 is shells + static pages only. Client `.env.local` `MONGODB_URI` copy still needed later at C5. Do C3 only in that session.

## Step checklist

- [x] C1 — docs/env template/status tracker
- [x] C2 — design system + UI primitives + dependencies (`framer-motion recharts sonner zod @tanstack/react-query better-auth`)
- [ ] C3 — public + dashboard shells, static pages
- [ ] C4 — API layer, providers, global state pages
- [ ] C5 — Better Auth (MongoDB adapter, JWT plugin) ⚠️ needs `MONGODB_URI, BETTER_AUTH_SECRET, BETTER_AUTH_URL`
- [ ] C6 — registration (depends S7 ImgBB proxy)
- [ ] C7 — login + Google + role redirects ⚠️ OAuth keys
- [ ] C8 — reload-safe role guards
- [ ] C9 — hero + search
- [ ] C10 — ProductCard + home discovery (depends S12)
- [ ] C11 — home rest + AI widget (depends S17)
- [ ] C12 — explore (build milestone)
- [ ] C13 — product details
- [ ] C14 — cart + checkout
- [ ] C15 — Stripe flow + result pages (depends S14)
- [ ] C16 — review interface
- [ ] C17 — become-seller + public seller profile
- [ ] C18 — buyer overview (depends S16)
- [ ] C19 — buyer purchases + downloads
- [ ] C20 — buyer reviews + profile
- [ ] C21 — seller overview + charts (build milestone, depends S16)
- [ ] C22 — seller add product (depends S8/S10)
- [ ] C23 — seller product management
- [ ] C24 — seller sales + earnings
- [ ] C25 — seller reviews + profile
- [ ] C26 — admin overview (depends S16)
- [ ] C27 — admin users + seller applications
- [ ] C28 — admin products + orders
- [ ] C29 — admin payments + review moderation
- [ ] C30 — final polish/README/prod readiness (build milestone)

Full scope + commit messages: `DEVELOPMENT_ROADMAP.md`.

## Files changed at C2

- `app/globals.css` — Plan-3 tokens (§3) as shadcn/Tailwind CSS vars: light (`--background #F7F8FC`, `--primary #7563ED`, `--primary-hover #6250D8`, navy/mint/lavender brand vars, semantic success/warning/info, `--radius 0.75rem`) and dark navy theme (`--background #171B32`, card `#212740`, primary lavender `#A99AFF` for contrast). Utilities added: `bg-primary-hover`, `bg-navy`, `text-mint`, `bg-lavender`, `text-success/warning/info`. Two documented derived shades: light `--muted-foreground #696E82` (darkened `#74798E` for AA) and dark `--primary-hover #C9C1FF` (lightened lavender for AA).
- `app/layout.tsx` — **Inter** via `next/font/google` (`--font-sans`, per Next 16 font docs in `node_modules/next/dist/docs/app/getting-started/fonts.md`) replaces Geist Sans; **Geist Mono retained** for numbers/code.
- `components/ui/button.tsx` — default variant hover now uses the exact token (`hover:bg-primary-hover`) instead of `hover:bg-primary/80`; shared variants/sizes otherwise unchanged.
- `components/ui/{input,label,card,badge,table,dialog,select,skeleton,textarea,dropdown-menu,pagination}.tsx` — 11 new shadcn primitives (Base UI style, generated by `npx shadcn@latest add … -y`). Note: the plan's "dropdown" is the `dropdown-menu` primitive.
- `package.json` / `package-lock.json` — added `framer-motion` ^15.0.3, `recharts` ^3.11.3, `sonner` ^2.0.8, `zod` ^4.6.7, `@tanstack/react-query` ^5.108.9, `better-auth` ^1.7.31 (installed at C2 per plan; Better Auth is **integrated** at C5, no auth code added here).

History — files changed at C1:

- `AGENTS.md` — appended master workflow after the Next.js-16 block (block preserved verbatim; `git diff` shows append-only after line 9).
- `PROJECT_STATUS.md` — this tracker (was 0 bytes).
- `DEVELOPMENT_ROADMAP.md`, `ARCHITECTURE.md`, `ENV_SETUP.md` — new canonical docs (roadmap/architecture/env copies byte-identical in `pixelmart-server/`; SHA-256 verified equal across both repos).
- `.env.example` — was empty and git-ignored; now client env **names only**, all values blank (master plan §7).
- `.gitignore` — added `!.env.example` after `.env*` so the template is trackable while secret env files stay ignored.
- Server mirrors (docs-only, no server code): `pixelmart-server/AGENTS.md`, `PROJECT_STATUS.md`, `.env.example` (names only), `DEVELOPMENT_ROADMAP.md`, `ARCHITECTURE.md`, `ENV_SETUP.md`.
- Root workspace (not a repo): `AGENTS.md`, `ARCHITECTURE.md`, `DEVELOPMENT_ROADMAP.md`, `ENV_SETUP.md`, `PROJECT_STATUS.md`, `README.md` → 2-line pointers to the canonical in-repo docs.

## Tests + results (C2)

- `npm run typecheck` — exit 0. `npm run lint` — exit 0. (No `build` at C2; builds required at C5/C12/C21/C30.)
- Contrast ratios computed from the token hex values (WCAG relative luminance, normal-text AA = 4.5:1):
  - Light: fg/bg 14.39:1 · fg/card 15.27:1 · muted-fg (`#696E82`)/bg 4.76:1, /card 5.06:1 · primary-hover fg (white/`#6250D8`) 5.74:1 · secondary fg 13.56:1 · accent fg 12.85:1 · destructive fg 4.83:1 · mint-on-navy 9.79:1.
  - Dark: fg/bg 15.97:1 · fg/card 13.85:1 · muted-fg (`#9296A8`)/bg 5.77:1, /card 5.00:1 · primary fg (navy/`#A99AFF`) 7.06:1 · primary-hover fg (navy/`#C9C1FF`) 10.13:1 · destructive fg 4.83:1.
  - ⚠️ Known marginal pair (locked token kept exact): white on light `--primary #7563ED` = **4.41:1** — passes AA large-text/UI (3:1), just under 4.5:1 for small button text. Revisit only with owner approval to shade the primary.
- First `npm install` attempt timed out at 120s and recorded nothing; rerun with a longer timeout completed (59 pkgs, 0 vulnerabilities). npm printed pre-existing ERESOLVE peer warnings (template's `eslint` ^10 vs `eslint-config-next` plugins expecting ≤9, resolved by overriding to 9.39.5 inside the plugin tree) — `lint` passes; flagging here, not introduced by C2 deps semantics.

History — C1 tests: typecheck/lint exit 0.
- `git check-ignore -v .env.local .env.production .env .env.example` — secret env files matched by `.env*` (line 32); `.env.example` matched only by the `!.env.example` negation (line 33) and shows as untracked in `git status` (trackable). No build run (C1 is docs-only; builds required at C5/C12/C21/C30).
- No dependencies added at C1. No server code touched (S1 not started).

## Env needs

- C2 needed **no secret values** (better-auth installed only; integration at C5). `.env.example` files contain names only. Owner must never paste secrets in chat.
- Upcoming gates (see `ENV_SETUP.md`): **S2 next** `MONGODB_URI` in server `.env` (+ client `.env.local` copy needed at C5), C5 `BETTER_AUTH_SECRET/URL`, S7 `IMGBB_API_KEY`, C7 Google OAuth keys, S10 `BLOB_READ_WRITE_TOKEN`, S14 Stripe keys, S17 `GEMINI_API_KEY`.

## Known issues

- Server repo discrepancy: master plan §1 audited `pixelmart-server/` as not-a-git-repo, but it is now a repo with one placeholder commit `9cc9d71 first commit` (3 empty files) and remote `sarkerCode/pixelmart-server`. Recorded here; S1 still owns real server init (Express+TS, health endpoint, `.gitignore`).
- **Until S1 adds a server `.gitignore`, do not create `pixelmart-server/.env`** — it would not be ignored by git.
- Resolved at C2: Inter replaces Geist Sans (Geist Mono kept); Plan-3 tokens replace shadcn defaults. Two derived shades (light muted-fg `#696E82`, dark primary-hover `#C9C1FF`) deviate from raw plan hexes solely to pass AA — see `globals.css` comments + Tests above. Locked light primary `#7563ED` kept exact at 4.41:1 with white text (see Tests).
- npm ERESOLVE peer warnings during C2 install (eslint 10 template vs Next plugin peers) — lint/typecheck pass; revisit only if a future install fails.

## Handoff

- Exact commit message: `feat(client): establish brand design system and ui primitives`
- `Git committed: YES` — owner instruction this session ("commit it and go further") overrides the plan's default never-commit handoff; hash is in `git log`. (History: C1 `17d3c30`/`6f24707`, S1 sync `2e5f8fe`.)
- Next step: C3 only, then STOP.
