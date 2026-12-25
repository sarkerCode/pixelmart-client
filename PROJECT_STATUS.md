# PixelMart Client — PROJECT_STATUS

Last updated: 2026-12-22 (C30 session). Canonical plan: `C:\Users\RuKu\.opencode\plan\pixelmart-master-plan.md`. Read this file + `pixelmart-server/PROJECT_STATUS.md` at every session start.

## Last completed

- **Transient auth-failure auto-retry (2026-12-25, ad-hoc)** — commit `a5da3dd` `feat(client): retry transient auth failures instead of erroring` (deployed prod via CLI + pushed). Owner report: login/dashboard showed "Invalid email or password" / "Could not verify your session" for ~1s, then worked on retry. Prod logs 2026-12-25 05:26–05:30Z proved it server-side, not the user's connection: Atlas `MongoServerSelectionError` (connection closed, `ReplicaSetNoPrimary`, 30s selection timeout at 05:26:53Z) closed the topology mid-request → `MongoTopologyClosedError` on sign-in/get-session even with the Dec-25 `hasBeenClosed` rebuild (that check runs pre-request; the close happens during connect). Fixes: (1) `app/api/auth/[...all]/route.ts` — `dispatchWithRetry` clones the request and, on 5xx/throw only, calls new `resetAuthHandler()` (`lib/auth.ts`) and retries once with a fresh Mongo client; 4xx returned as-is. (2) `lib/api.ts` — new `retryTransient` (600ms/1.5s/3s backoff; retries network/401/429/5xx, never definitive 4xx like 403/404), used by `AuthProfileProvider` (stays `pending`/skeleton through blips instead of the error card; blocked 403 still immediate) and login `resolveDestination`. (3) Login submit retries once on 5xx/thrown sign-in only — wrong password (401, verified single attempt in dev logs) never retries. Verified: typecheck+lint exit 0; local + prod Playwright — wrong password errors correctly, correct login lands on `/dashboard/admin/users` with no verify-error card. Note: server-side Express JWKS/DB blips are covered by the same client retries; if Atlas `ReplicaSetNoPrimary` windows recur frequently, check the Atlas cluster itself (elections/overload), not client code.

- **One-click night mode toggle (2026-12-25, ad-hoc)** — commit `2fa03eb` `feat(client): add one-click night mode toggle` (deployed prod via CLI + pushed; see `NIGHT_MODE.md` in this repo for the full step-by-step process/resume checklist). Infrastructure already existed (next-themes provider `components/providers.tsx`, `.dark` tokens + `@custom-variant dark` in `app/globals.css`, hidden `d`-key hotkey in `theme-provider.tsx`); only a visible toggle was missing. New `components/theme-toggle.tsx` (CSS-driven Sun/Moon swap, `resolvedTheme` click, persists via next-themes localStorage) placed in the public header (desktop cluster + mobile top bar) and the dashboard topbar (all roles via the shared shell). Verified: typecheck+lint exit 0; local + prod Playwright — toggle flips `html.dark` on home/dashboard, persists across reload, screenshots reviewed. First prod deploy attempt failed with transient `fetch failed`; retry succeeded.

- **Admin profile edit section (2026-12-25, ad-hoc)** — commit `2b7ca67` `feat(client): add profile edit section for admin` (committed locally, **not pushed**; deployed prod via CLI). Admin had no profile page (buyer/seller did, sidebar had no Profile item). New `app/dashboard/admin/profile/page.tsx` reuses `ProfileSettings` (default variant: name/phone/bio/photo via the existing `PATCH /api/users/me` whitelist, which already allows any signed-in role; email/role/status stay locked display fields) and the Admin console sidebar group gains **Profile** (`/dashboard/admin/profile`, `UserRound`). Bio placeholder neutralized to "A line or two about you." for all variants. Verified: typecheck+lint exit 0; local + prod Playwright admin flow — sidebar Profile link visible, page loads prefilled, name edit → "Profile saved" → persists after reload → reverted to original (no residual change).

- **Admin restore archived product (2026-12-25, ad-hoc)** — commits client `518b67e` `feat(client): add restore action for archived products`, server `200d1f2` (owner pattern: committed locally, **not pushed**; both deployed prod via CLI, server first). Archived products in `/dashboard/admin/products` previously only offered Delete. Server: new `PATCH /api/products/admin/:id/restore` (`verifyAdmin`, archived → approved, clears `rejectionReason`, 409 for non-archived). Client: archived rows now show a **Restore** button (RotateCcw) calling it, with `refresh()` invalidating admin-products/admin-stats/products. Verified: server `tsc --noEmit` + `build` + 14/14 tests, client typecheck+lint exit 0; local + prod API flow on the one archived product ("Silhouette Icon Set"): restore 200 approved → public GET 200 → second restore 409 → archive back 200 → public GET 404 (left archived as found); prod Playwright: Restore button visible on the archived row.

- **Google sign-up on register page (2026-12-25, ad-hoc)** — commit `0b189bb` `feat(client): add google sign-up to register page` (owner instructed; committed locally, deployed live via CLI). `app/(public)/register/page.tsx` now mirrors the login form: "Continue with Google" (`signIn.social`, `callbackURL: "/login"`) + "or sign up with email" divider above the email form; the shared `formError` alert moved above the button so OAuth errors surface too; submit/Google buttons disable each other while loading. First-time Google users get an account created server-side (existing OAuth config in `lib/auth.ts`), land on `/login` signed in, and the login session effect routes them to their role dashboard. Verified: typecheck+lint exit 0; prod `/register` 200, Playwright confirms button+divider visible and click starts the Google OAuth flow (intercepted/aborted in test).

- **Dashboard sidebar soft-navigation fix (2026-12-25, ad-hoc)** — commit `22e03ef` (owner instructed), deployed live via CLI (client only). Owner report: every dashboard sidebar click (buyer/seller/admin) looked like a full-page reload. Cause was not the links (`components/layout/dashboard-shell.tsx` already uses `next/link`) but `AuthProfileProvider`: the fetched profile was keyed by `pathname`, so each navigation dropped status to `pending` and `DashboardAuthShell`/`RoleGuard` swapped the whole shell (sidebar included) for skeletons while `/api/users/me` refetched. Fix in `components/auth/auth-profile-provider.tsx`: profile cached per `userId` (path key removed); navigation still re-checks `/api/users/me` in the background (pathname kept in effect deps, so role/block changes apply next navigation) but serves the cached profile meanwhile — pending only on first fetch for a user. Verified: typecheck+lint exit 0; local Playwright admin flow (login → Users/Products/Overview clicks) shows no reload (window marker survives), sidebar DOM node identical across clicks, zero skeleton flashes, headings update. Prod verify after deploy (Playwright, same marker/node checks on production) also passed.

- **Production login fix — closed Mongo topology (2026-12-25, ad-hoc)** — commit `4c6ce29` (owner instructed), deployed live via CLI (client only). Admin login on production failed with "Could not verify your session": runtime logs showed `MongoTopologyClosedError: Topology is closed` on `POST /api/auth/sign-in/email` + `GET /api/auth/get-session`, and `/api/auth/jwks` returned 500, so the Express server could not verify JWTs (`/api/users/me` 401). Root cause: the deployed build cached one module-scope MongoClient in `lib/auth.ts`; once a warm Vercel instance's topology closed, every auth DB op failed until the instance recycled. Fix (written 2026-12-24, verified + deployed this session): `lib/auth.ts` now caches client+handler on `globalThis` and `getAuthHandler()` rebuilds both per request when `client.s.hasBeenClosed` is set; `app/api/auth/[...all]/route.ts` resolves the handler per request. Verified: driver v7 `hasBeenClosed` false→true on `close()` and fresh-client ping OK (temp script, deleted); local dev full flow sign-in/token/`/api/users/me` 200 (admin/active); typecheck+lint exit 0; after `vercel deploy --prod` prod JWKS 200 (kid unchanged `6b27f3e018c6dc57729273e0`) and prod sign-in→token→`/api/users/me` all 200 as admin/active.

- **Database renamed `test` → `pixelmartdb` (2026-12-24)** — commits client `c5b38ee` `fix(client): use pixelmartdb for better auth store`, server `12598ed` (pushed + deployed prod via CLI). Better Auth store now explicitly `client.db("pixelmartdb")` in `lib/auth.ts`; server connects with Mongoose `dbName: "pixelmartdb"`. Data + indexes copied from `test` (all 13 collections; JWKS keys preserved so sessions/tokens remain valid). Old `test` kept as rollback. Verified local + live prod (health/categories/JWKS kid unchanged, login 200).

- **Requirements-fix batch (2026-12-24, ad-hoc, from REQUIREMENTS_WORKFLOW.md)** — client commits `efec22c` (ARCHITECTURE sync), `66b11e8` (password strength enforced in sign-up route), `3ce783d` (`/dashboard/admin/sellers` redirect), `d72fd10` (`/checkout/failed` page + kind), `7e888b3` (category name on product details), `27eee86` (nav "Explore Products"), `97e6b69` (footer socials X/Facebook/Instagram/LinkedIn), `0680cbf` (admin users registration date), `6726ac4` (full order ID), `c10769c` (dashboard avatar image), `2c78543` (Reveal scroll animations), `e1bc2a7` (buyer recent downloads), `2c37c2b` (admin monthly sales chart), `80a8965` (admin product seller name), `fceb8b5` (admin payment buyer column), `b77677a` (hero real product previews w/ tile fallback), `1ca6355` (explicit required thumbnail field on add-product; cover = first image, previews capped so total ≤ limit). Server companions RS1–RS7 in `pixelmart-server/REQUIREMENTS_WORKFLOW.md`. Verified per step (typecheck+lint). **Committed locally; NOT pushed, NOT deployed** — owner to push + CLI deploy both projects, then smoke login/sign-up once.

- **Session-check UX fix (2026-12-23, ad-hoc)** — commit `fix(client): recover from failed session verification on login` (owner instructed the commit): `/login` showed an endless "Checking your session..." spinner with only a transient toast when the post-session `/api/users/me` call failed. `login-form.tsx` now tracks the failed verification and renders a "Could not verify your session" card with **Try again** (re-resolves the destination) and **Sign out**. Root cause was server-side JWT rejection, fixed in `pixelmart-server` (see its `PROJECT_STATUS.md`). Tests: typecheck + lint pass; deployed live via CLI.

- **B12 (betterment)** — `refactor(client): extract shared product upload hooks` (committed+pushed 2026-12-23, **not deployed** — batching rule, deploy only when testing requires it): extracted `lib/product-form.ts` (constants, `formatBytes`/`slugify`/`fileExtension`, product-file selection validation, shared field validation, `uploadPreviewImages` ImgBB loop, `uploadProductFileToBlob` private-Blob upload) and `components/dashboard/use-preview-images.ts` (compression + object-URL state, per-form limit messaging preserved); add/edit forms now consume them (−100/−96 lines; behavior/messages unchanged). Tests: typecheck+lint+build pass, Playwright smoke 19/19 local (guest scope — signed-in seller flows not exercisable without test accounts).
- **B9 (betterment, labelling only)** — `feat(client): label seller earnings as estimates pending payout setup` (committed+pushed+deployed 2026-12-23): seller Earnings/Sales pages + Overview stat now label net as "estimated" with manual-settlement notes (“payouts are settled manually outside PixelMart”); earnings-history monthly net aligned to gross−commission (was independent 90% rounding, ≤1¢ edge — same unification as B6 server). Files: `seller-earnings.tsx`, `seller-sales.tsx`, `seller-overview.tsx`. Tests: typecheck+lint+build pass; labels verified in built chunks; live seller routes 200 (authed content not probed). Full Stripe Connect payouts remain an owner decision.
- **B11 (betterment)** — `feat(client): add sitemap robots and social preview image` (committed+pushed+deployed 2026-12-23): `lib/site-url.ts` shared origin helper (`NEXT_PUBLIC_APP_URL` → `BETTER_AUTH_URL` → localhost; layout `metadataBase` now uses it — prod `og:image` resolved to the real domain instead of prior localhost fallback), `app/sitemap.ts` (force-dynamic; 10 static routes + approved products/sellers from S12 API, graceful static-only fallback), `app/robots.ts` (allow `/`, disallow `/api/`, `/dashboard/`, `/checkout`), branded `app/opengraph-image.tsx` + `app/twitter-image.tsx` (1200×630, navy/primary/mint tokens). Tests: typecheck+lint+build pass; local sitemap/robots/OG/twitter all 200; **live verified**: robots prod domain, sitemap **20 URLs** (10 static + 8 seed products + 2 sellers), OG image 200 PNG, home `og:image` on prod domain.
- **B8 (betterment, documentation choice)** — `docs(client): document scope limitations for refunds and earnings` + server companion: refunds/order-cancellation and seller payouts documented as deliberate out-of-scope in both READMEs (final sales; earnings are estimates, no payout rail; `cancelled` status unreachable). Also filled production live URLs in both READMEs (guide D5 closed). Building refunds remains a possible future owner decision.
- **B7 (betterment)** — `ci(client): add github actions pipeline and security headers` + `ci(server): add github actions pipeline` (committed+pushed+deployed 2026-12-23): GitHub Actions on push/PR in both repos (client: `npm ci`→typecheck→lint→build with dummy build-only env values; server: typecheck→typecheck:api→build→test) — **both first runs green on GitHub** (client `61fcbb5`, server `eff4ddc`, verified via API). Security headers in `next.config.ts` (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`; CSP deliberately deferred until tested against Stripe/ImgBB) — verified locally + live. Removed unused `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` from `.env.example`, README, and both `ENV_SETUP.md` copies (hashes re-verified identical). Playwright e2e stays local-only in CI scope.
- **B6 (server, for cross-repo state)** — `test(server): add unit tests for pricing and dto safety` (14 Vitest tests: order pricing, earnings split, public-DTO key-leak scan; pure-helper extractions, no client change). See server `PROJECT_STATUS.md`.
- **B5 (betterment)** — `test(client): add playwright route smoke coverage` (committed+pushed 2026-12-23): `@playwright/test` devDependency, `playwright.config.ts` (build+start webServer on :3100, Chromium), `e2e/smoke.spec.ts` (**19 tests**: 11 public routes 200+title, login form renders, unknown-route 404, guest redirects with `returnTo` for `/dashboard`, buyer/seller/admin, admin/categories, `/checkout`); `test:e2e` script; `/test-results/`+`/playwright-report/` gitignored. Guest-only scope by design (no seeded accounts/mutating prod calls). Tests: `npm run test:e2e` **19/19 twice** (2.5–3.2m incl. production build); typecheck+lint pass. Files: `playwright.config.ts`, `e2e/smoke.spec.ts`, `package.json`, `package-lock.json`, `.gitignore`.
- **B4 (betterment)** — `feat(client): add admin categories management page` (committed+pushed 2026-12-23 per owner instruction, deployed live via CLI): `/dashboard/admin/categories` backed by S8 (`GET /api/categories/all`, `POST`, `PATCH /:id`, `PATCH /:id/status`) — table (all statuses, alphabetical), name filter, create/rename dialog with duplicate-409 surfaced inline, activate/deactivate, invalidations for `["categories"]` + `["admin-stats"]`; nav item added to the admin group (`Tags` icon). Reuses existing `CategorySummary` type (identical S8 DTO — no `lib/types.ts` change). Files: `components/dashboard/admin-categories.tsx`, `app/dashboard/admin/categories/page.tsx`, `components/layout/dashboard-shell.tsx`. Tests: typecheck+lint+build pass (route in table), local `next start` `/dashboard/admin/categories` 200, live 200 (brief edge propagation delay observed). No server change.
- **B3 (betterment)** — `fix(client): redirect bare dashboard route to role overview` (**uncommitted, deployed live via CLI 2026-12-23**): new `app/dashboard/page.tsx` redirects by current DB role (skeleton while redirecting; shell/layout already gate guests/blocked); sidebar `/dashboard` link (G1) no longer 404s — live `/dashboard` 200, `/dashboard/buyer|admin` 200 regression-checked. Also updated the stale bare-`/dashboard` comment in `components/auth/login-form.tsx`. Tests: typecheck+lint+build pass (route table gains `/dashboard`), local `next start` smoke `/dashboard` 200.
- **Deployment + safeguards (2026-12-23)** — production live: client `https://pixelmart-client-pro.vercel.app`, server `https://pixelmart-server-pro.vercel.app` (Vercel team `ruku1`, Node 24.x). Root cause of the first broken deploys: projects were Git-linked to vercel.com/new **template repos** (`sarkerCode/pixelmart-client-pro`/`-server-pro`), not these real repos — deployed via CLI from local folders until owner reconnects Git (guide D6). Added do-not-harm sections to both repos' `AGENTS.md` (never switch Vercel account, never dashboard-redeploy, CLI-only deploys, no env pulls into repo, read-only prod probing) + `.vercelignore` (`.env*`, `.vercel`) in both repos. Server-side companion fixes (uncommitted): `vercel.json` explicit build/output, dynamic `import("jose")` in `src/middleware/auth.ts`. Smoke: health/categories/products/home 200, all client routes 200, auth ok/JWKS 200, CORS exact-origin, JWT guard 401s, SSR product page. Suggested commits: `docs(client): add production safeguards and deployment status`, `docs(server): add production safeguards and deployment status`, `fix(server): fix vercel functions deployment and jose esm loading` (server repo files listed there), `fix(client): redirect bare dashboard route to role overview` (B3 files: `app/dashboard/page.tsx`, `components/auth/login-form.tsx`).
- **C30** — `docs(client): finalize readme and production readiness` (real project README, OG/Twitter/robots/keywords metadata with safe metadataBase, a11y heading fix (topbar `h1` → neutral), env-secret audit clean, Vercel env checklist documented, production build + **65/65** route load/reload smoke). **The full master plan (C1–C30, S1–S20) is complete.**
- **S20** (server) — `docs(server): add vercel production entrypoint and readme` (`d381db8` in `pixelmart-server`: `api/index.ts` serverless handler + `vercel.json` rewrites, production README; entrypoint smoke 4/4). **All server steps S1–S20 are done.**
- **S19** (server) — `feat(server): harden validation security and production cors` (`ce634ad`: AI/upload rate limits, 1MB JSON cap + 413, prod CORS/trust-proxy audit; 8/8 + 5/5 live checks).
- **C29** — `feat(client): add admin payments and review moderation` (`/dashboard/admin/payments` read-only safe ledger w/ transaction search + status filter backed by a new admin payments endpoint; `/dashboard/admin/reviews` moderation w/ search/rating filters and remove-with-required-reason; live check 16/16).
- **C28** — `feat(client): add admin products and orders management` (`/dashboard/admin/products` all-statuses moderation w/ approve/reject-reason/archive/delete; `/dashboard/admin/orders` read-only search/filter/detail backed by a new admin orders endpoint with buyer summaries and paid transaction ids; live check 16/16).
- **C27** — `feat(client): add admin users and seller applications` (`/dashboard/admin/users` searchable table + manage dialog (role change, block/unblock, last-admin note and server message surfacing); `/dashboard/admin/seller-applications` queue with status filter, detail dialog, approve and reject-with-required-reason; typecheck/lint/build pass, routes 200).
- **C26** — `feat(client): add admin dashboard overview` (`/dashboard/admin` from S16: users by role, products/pending, orders, verified revenue, monthly revenue + registrations Recharts, category distribution; admin navy sidebar applied per plan §3; typecheck/lint/build pass, route 200).
- **C25** — `feat(client): add seller reviews and profile pages` (`/dashboard/seller/reviews` read-only w/ product+rating filters backed by a new seller-scoped endpoint; `/dashboard/seller/profile` reusing the generalized `ProfileSettings` with public storefront link + approved count; live check 14 pass + 1 explained artifact).
- **C24** — `feat(client): add seller sales and earnings pages` (`/dashboard/seller/sales` line table with gross/10%/90% from the new scoped `GET /api/stats/seller/sales`; `/dashboard/seller/earnings` totals + 6-month net history from S16; live check 12/12).
- **C23** — `feat(client): implement seller product management` (`/dashboard/seller/products` table w/ status filter, rejection banner, view/edit/archive + confirm dialog, pagination; `/products/[id]/edit` form w/ edit→pending notice, image management, optional Blob file replacement; live sequence 10/10).
- **C22** — `feat(client): implement seller add product form` (`/dashboard/seller/products/add`: all fields, S8 category select, ImgBB-proxy previews w/ client compression, product file direct to private Blob via S10 token passthrough with progress + retry-without-reupload, → pending; full network sequence live-verified 7/7 incl. real passthrough upload).
- **C21** — `feat(client): add seller overview with charts` (`/dashboard/seller` from S16: status counts, units/gross/10%/90%, weighted avg rating, Recharts 6-month units+gross chart, best sellers; build milestone passed).
- **C20** — `feat(client): add buyer reviews and profile pages` (`/dashboard/buyer/reviews` reusing C16 edit/delete furniture against S15 `/me`, removed reviews flagged; `/dashboard/buyer/profile` with name/phone/bio + ImgBB-proxy photo, email/role/status locked; typecheck/lint/build pass, routes smoke 200).
- **C19** — `feat(client): add buyer purchases and downloads` (`/dashboard/buyer/purchases`: paginated S13 table, detail dialog with items/totals/statuses/paid-at/transaction-id, per-item S15 downloads for paid orders via authed object-URL helper; server DTO gained paid `transactionId`); typecheck/lint/build pass, live check 6/6.
- **C18** — `feat(client): add buyer dashboard overview` (`/dashboard/buyer` inside the C8 buyer guard: 4 stat cards + recent purchases, all from S16 `GET /api/stats/buyer`, no client-side stat math; typecheck/lint/build pass).
- **S18** (server) — `chore(server): add seed script and index verification` (`7413efe` in `pixelmart-server`: guarded idempotent `npm run seed` demo catalog, left in the dev DB; verified twice-run + production refusal + API checks). See server `PROJECT_STATUS.md`.
- **S16** (server) — `feat(server): add aggregation dashboard statistics` (`f49fdd0` in `pixelmart-server`: scoped buyer/seller/admin `$aggregate` endpoints with 10%/90% seller split, zero-filled monthly series; 21/21 live checks). See server `PROJECT_STATUS.md`.
- **C17** — `feat(client): add become seller and public seller profile` (protected `/become-seller` with AuthProfile guard, status cards for pending/approved/rejected + re-apply prefill; server-rendered `/sellers/[id]` with approved-product grid — the C13 seller links now resolve; typecheck/lint/build pass, live smoke 8 pass + 2 explained harness artifacts).
- **C16** — `feat(client): implement product review interface` (verified reviews section on `/products/[id]`: paginated list, star/comment form for eligible buyers, own-review edit + confirm-dialog delete, seller-own-product and non-buyer/guest states; server enforces paid-only/one-per-buyer at S15; typecheck/lint/build pass).
- **S15** (server) — `feat(server): add secure downloads and reviews api` (`c26b1e2` in `pixelmart-server`: paid-gated private Blob streaming, paid-only reviews with rating recompute + admin soft-remove; 36/36 live checks). See server `PROJECT_STATUS.md`.
- **C15** — `feat(client): add stripe flow and payment result pages` (checkout creates the S13 order then redirects to the S14 hosted Stripe session, with same-order retry if session creation fails; `/checkout/success` + `/checkout/cancelled` show server-verified status via polling `GET /api/orders/:id` — redirect/`session_id` never trusted as proof of payment; typecheck/lint/build pass, route smoke 6/6).
- **S14** (server) — `feat(server): integrate stripe checkout and webhook` (`3a1ffd1` in `pixelmart-server`: hosted session from order snapshot, signature-verified webhook, transactional exactly-once paid transition; 17/17 live checks). See server `PROJECT_STATUS.md`.
- **C14** — `feat(client): add cart and checkout pages` (guest-allowed localStorage cart with dedupe + header badge + card/detail add buttons; protected `/checkout` resolving DB profile reload-safely, buyer-only, posts to S13 with server-confirmed totals, revalidation errors surfaced inline with cart preserved; typecheck/lint/build pass, cart store 8/8 + route smoke 8/8).
- **S13** (server) — `feat(server): add orders api with server price validation` (uncommitted this session, see handoff below; `src/modules/order` in `pixelmart-server`: buyer create with DB-recomputed prices/discounts + forged-price stripping — `POST /api/orders {items:[{productId, quantity?}]}` → snapshotted items, unapproved/own rejected; own-only paginated list/detail; 22/22 live checks pass). See server `PROJECT_STATUS.md`.
- **C13** — `feat(client): build product details page` (`/products/[id]` server-fetched, gallery, full details, seller link, rating summary, guest-aware buy actions, approved-only 404; browser-verified) — committed this session, see `git log`.
- **C12** — `feat(client): implement explore search filter sort pagination` (`c25b197`: `/explore` grid with URL-synced debounced search, category/price/rating/fileType filters, sort, pagination, clear-filters, empty/error states; browser-verified incl. reload persistence; build milestone passed).
- **C11** — `feat(client): complete home sections and ai recommendations` (`6cb5930`: Featured Creators + latest 4 reviews from `/api/home`, AI widget backed by S17 (live Gemini verified in the browser), Why PixelMart, How It Works, Become-a-Seller CTA).
- **S17** (server) — `feat(server): add gemini ai recommendation endpoint` (`e644724` in `pixelmart-server`: `POST /api/ai/recommend` approved-catalog prompt → Gemini → DB id re-validation → public DTOs with graceful fallbacks; default model `gemini-flash-lite-latest` after live 404s on retired 2.5 models). Rechecked before commit (no defects; tsc/build pass).
- **C10** — `feat(client): add product card and home discovery sections` (`775d645`: `ProductCard` equal-height aspect-[4/3] + Featured/Trending/Recently Added from `/api/home`, skeleton/empty/error states).
- **C9** — `feat(client): build hero with marketplace search` (`819dbbc`: home hero headline/search → `/explore?search=…`, asset-type collage, CTAs, Framer Motion collage with reduced-motion support).
- **S12** (server) — `feat(server): add product discovery and home feeds api` (`d18f8c2` in `pixelmart-server`: approved-only public list `$text` search + filters/sorts/pagination, approved-only detail, `/api/home` featured/trending/recent/creators/latestReviews; public DTO hides `storageKey`; 25/25 live checks pass). See server `PROJECT_STATUS.md`.
- **S11** (server) — `feat(server): add admin product moderation api` (`27700dc` in `pixelmart-server`: admin list all statuses + filters/pagination, approve, reject-with-stored-reason, archive, hard delete with Blob cleanup; 28/28 live checks pass).
- **S10** (server) — `feat(server): add seller product crud with private blob storage` (`27e0621` in `pixelmart-server`: seller create forced-pending + active-category/storageKey-prefix gates, own list/detail, update→pending, soft-archive; Blob token endpoint with live private upload verified).
- **S9** (server) — `feat(server): add seller application workflow` (`af9ea39` in `pixelmart-server`: buyer submit/duplicate-pending, own status, admin list/detail, transactional approve → role=seller, reject-with-reason; 27/27 live checks pass).
- **C8** — `feat(client): add reload-safe role route guards` (`75145f1` + recheck fix `091a930`: buyer/seller/admin segment guards + auth-profile provider + session-wired shells; skeleton while pending, blocked screen, wrong-role → `/unauthorized`; browser-verified direct-nav + refresh per role, retry/pathname-refetch re-verified live).
- **S8** (server) — `feat(server): add category management api` (`2cbc515` in `pixelmart-server`: public active-only list, admin create/rename/activate/deactivate with 409 duplicates, `assertCategoryActive` for S10; 23/23 live checks pass). See server `PROJECT_STATUS.md`.
- **C7** — `feat(client): implement login google auth and redirects` (`f63324b`: `/login` email/password + Google, session-aware redirect by current DB role, sanitized `returnTo`, blocked-user sign-out, no forgot-password per brief).
- **C6** — `feat(client): implement registration with imgbb upload` (`4ca8335`: `/register` page, zod ≥6 + upper + lower + confirm-match, client photo compression, S7 ImgBB proxy upload + profile patch, toasts/field errors, success → login link, no role selector).
- **S7** (server) — `feat(server): add user profile admin users and imgbb proxy` (`ec67f8e` in `pixelmart-server`: `/api/users/me` whitelist profile, public seller profile, admin list/role/status with last-active-admin guard, `POST /api/uploads/imgbb` magic-byte-validated proxy; 29/29 live checks pass). Server env gates resolved (`IMGBB_API_KEY`, `BETTER_AUTH_URL`, `CLIENT_URL` all set locally). See server `PROJECT_STATUS.md`.
- **S6** (server) — `feat(server): add jwt verification and rbac middleware` (`59fc1f3` in `pixelmart-server`: JWKS `verifyToken` via `jose`, DB-current role/status authorization, buyer/seller/admin guards, ownership helpers; verified live with a real C5 JWT). Server README/ARCHITECTURE document the flow (architecture copied identical here).
- **C5** — `feat(client): integrate better auth with mongodb adapter` (`16ce6b3`: Better Auth server + MongoDB adapter + JWT plugin + role/status additionalFields, `[...all]` route, JWT client plugin; build + live auth checks pass).
- **C4** — `feat(client): add api layer providers and global state pages` (`9d2dcde`: `lib/api.ts` typed fetch + `ApiError`, `lib/types.ts`, QueryClient/Toaster `Providers`, global loading/error/not-found, `/unauthorized`).
- **C3** — `feat(client): add public and dashboard app shells` (`4931660`: public Navbar/Footer, dashboard sidebar/topbar shell, static About/Contact/Privacy/Terms).
- **S5** (server) — `feat(server): add marketplace models and indexes` (`aac6b09` in `pixelmart-server`: User mirror/Category/Product/Order/Payment/Review/SellerApplication + plan indexes created & verified on Atlas). See server `PROJECT_STATUS.md`.
- **S4** (server) — `feat(server): add middleware and central error handling` (`95867dc` in `pixelmart-server`: CORS allowlist from `CLIENT_URL`, Helmet, secret-free logging, Stripe raw-body reservation, central error/404 JSON; 16/16 live HTTP checks passed).
- **S3** (server) — `feat(server): connect mongodb via mongoose` (`e7f62e7` in `pixelmart-server`: `globalThis`-cached connection, graceful shutdown, DB-aware health; verified live against Atlas).
- **S2** (server) — `chore(server): add env config and validation` (`1953978` in `pixelmart-server`: central typed env via dotenv, fail-fast validation, secrets never logged; owner `MONGODB_URI` gate resolved in gitignored server `.env`).
- **C2** — `feat(client): establish brand design system and ui primitives` (`adbfee9`: Plan-3 tokens, Inter, 11 new shadcn primitives, design-system dependencies).
- **S1** (server) — `chore(server): initialize express typescript backend` (`47e7342` in `pixelmart-server`: Express+TS strict skeleton, `GET /api/health` verified 200, dev/build/start scripts, `.gitignore`). See server `PROJECT_STATUS.md`.
- **C1** — `docs(client): add handoff docs env template and status tracker` (`17d3c30` in this repo; server mirror `6f24707`).
- Before C1: only the pre-existing `941c0c7 feat: initial commit` (Next.js 16.5.1 App Router, React 19.3.1, TS strict, Tailwind 4, shadcn/ui Base UI, only `button.tsx` + `theme-provider.tsx`, Geist Sans/Mono fonts).

## Next checkpoint

- Owner actions: (1) reconnect Vercel Git to the real repos `sarkerCode/pixelmart-client` / `pixelmart-server` (guide D6 — projects still point at template repos, so pushes do not auto-deploy yet; CLI deploys work meanwhile); (2) add the production Google OAuth callback `https://pixelmart-client-pro.vercel.app/api/auth/callback/google` and create the Stripe webhook endpoint for `https://pixelmart-server-pro.vercel.app/api/payments/webhook` (then update `STRIPE_WEBHOOK_SECRET` on the server project + redeploy server via CLI). Next agent step: none — requirements audit (2026-12-23) closed B10/B13/B14 as out-of-scope (master plan C7 excludes email-verification/forgot-password “per brief”; S15/§10 require only paid-gated private downloads; logging scope is S4 secret-free logs). Do not build them without a requirement change. B12 refactor is committed but **not yet deployed** (batching rule); deploy it when the owner wants it live or with the next batch.

## Step checklist

- [x] C1 — docs/env template/status tracker
- [x] C2 — design system + UI primitives + dependencies (`framer-motion recharts sonner zod @tanstack/react-query better-auth`)
- [x] C3 — public + dashboard shells, static pages
- [x] C4 — API layer, providers, global state pages
- [x] C5 — Better Auth (MongoDB adapter, JWT plugin) — gate resolved (owner set client `.env.local` names)
- [x] C6 — registration (depends S7 ImgBB proxy)
- [x] C7 — login + Google + role redirects (owner OAuth keys provided locally)
- [x] C8 — reload-safe role guards
- [x] C9 — hero + search
- [x] C10 — ProductCard + home discovery (depends S12)
- [x] C11 — home rest + AI widget (depends S17)
- [x] C12 — explore (build milestone)
- [x] C13 — product details
- [x] C14 — cart + checkout
- [x] C15 — Stripe flow + result pages (depends S14)
- [x] C16 — review interface
- [x] C17 — become-seller + public seller profile
- [x] C18 — buyer overview (depends S16)
- [x] C19 — buyer purchases + downloads
- [x] C20 — buyer reviews + profile
- [x] C21 — seller overview + charts (build milestone, depends S16)
- [x] C22 — seller add product (depends S8/S10)
- [x] C23 — seller product management
- [x] C24 — seller sales + earnings
- [x] C25 — seller reviews + profile
- [x] C26 — admin overview (depends S16)
- [x] C27 — admin users + seller applications
- [x] C28 — admin products + orders
- [x] C29 — admin payments + review moderation
- [x] C30 — final polish/README/prod readiness (build milestone)

Full scope + commit messages: `DEVELOPMENT_ROADMAP.md`.

## Files changed at C30

- `README.md` — rewritten for the real project: name/purpose, live-URL placeholders, full feature list, tech stack (runtime + dev npm packages), getting started, env-name table, and the Vercel deployment checklist.
- `app/layout.tsx` — SEO metadata: `metadataBase` (guarded `NEXT_PUBLIC_APP_URL`), keywords, OpenGraph, Twitter card, robots.
- `components/layout/dashboard-shell.tsx` — topbar page label changed from `h1` to neutral text (each dashboard route now has exactly one `h1` in content).
- No new dependencies, no new env vars. (Server docs mirror synced separately.)

History — files changed at C29:

- `components/dashboard/admin-payments.tsx` + `app/dashboard/admin/payments/page.tsx` — read-only payment ledger table (truncated transaction id + gateway, order id/status/total, amount, status badge, validated/created timestamps), transaction search + status filter, pagination, skeleton/error/empty states.
- `components/dashboard/admin-reviews.tsx` + `app/dashboard/admin/reviews/page.tsx` — review moderation list (buyer, stars, product link, removed flag + reason), comment search + rating filter, remove dialog with **required reason** (server soft-removes and recomputes the product rating), pagination.
- `lib/types.ts` — `AdminPayment`, `AdminPaymentsPage`.
- Server companion (same checkpoint): `payment.controller.ts` `listAdminPayments` (transaction regex search, status filter, pagination, safe DTO + minimal order summary) mounted at `GET /api/payments/admin` behind `verifyAdmin` in `payment.routes.ts`; README updated.
- No new dependencies, no new env vars.

History — files changed at C28:

- `components/dashboard/admin-products.tsx` + `app/dashboard/admin/products/page.tsx` — S11-backed moderation: all statuses, status filter + search, pagination; approve / reject-with-required-reason / archive / hard-delete (confirm dialog; the server also removes the Blob) with per-product reason display.
- `components/dashboard/admin-orders.tsx` + `app/dashboard/admin/orders/page.tsx` — read-only orders table (order id/date, buyer name+email, item count, total, payment/order badges), search by order id or buyer email/name, combined status filter, detail dialog (items, totals, statuses, placed/paid timestamps, transaction id, buyer). **No mark-paid UI** (explicit note in the dialog).
- `lib/types.ts` — `AdminProductsPage`, `AdminOrder`, `AdminOrdersPage`.
- Server companion (same checkpoint): `order.controller.ts` `listAdminOrders` (id or buyer-email/name search, payment-vs-order status filter, paginated, buyer summaries + paid transaction ids) and `getAdminOrder`, mounted at `GET /api/orders/admin(/:id)` behind `verifyAdmin` **before** the buyer `/:id` route; README updated.
- No new dependencies, no new env vars.

History — files changed at C27:

- `components/dashboard/admin-users.tsx` + `app/dashboard/admin/users/page.tsx` — S7-backed user table (search by name/email/phone, pagination), manage dialog: role select + save (`PATCH /:id/role`), block/unblock (`PATCH /:id/status`), last-active-admin note, server 400 messages surfaced inline.
- `components/dashboard/admin-seller-applications.tsx` + `app/dashboard/admin/seller-applications/page.tsx` — S9-backed queue (status filter, pagination, applicant summary cards), detail dialog with full store description, approve (`PATCH /:id/approve`), reject flow with required reason (`PATCH /:id/reject`), already-decided state.
- `lib/types.ts` — `AdminUsersPage`, `AdminSellerApplication`, `AdminSellerApplicationsPage`; `UserSummary.createdAt?`.
- No new dependencies, no new env vars, no server changes (S7/S9 endpoints already exist and were live-verified at those steps).

History — files changed at C26:

- `components/dashboard/admin-overview.tsx` + `app/dashboard/admin/page.tsx` — admin overview inside the C8 admin guard: 4 stat cards (users with role breakdown, products with pending/approved, orders, webhook-verified revenue), Recharts monthly revenue + registrations bar charts over the S16 zero-filled series, and category distribution with proportional bars (inactive categories flagged; link to product moderation). Loading/error states. No dummy data.
- `components/layout/dashboard-shell.tsx` — **admin navy sidebar** (plan §3: navy sidebar + white content) applied when the signed-in role is admin: navy surfaces, white/70 links with white active state, adjusted headings/borders/profile text; other roles unchanged.
- `lib/types.ts` — `AdminStats`.
- No new dependencies, no new env vars, no server changes.

History — files changed at C25:

- `components/dashboard/seller-reviews.tsx` + `app/dashboard/seller/reviews/page.tsx` — read-only reviews on own products with product and rating filters, pagination, buyer avatar/name/stars/date/product link/comment, skeleton/error/empty states.
- `components/dashboard/profile-settings.tsx` (moved from `buyer-profile.tsx`, generalized) + `app/dashboard/seller/profile/page.tsx` — `ProfileSettings({variant})`: the C20 form unchanged for buyers; the seller variant adds a public-storefront card (link to `/sellers/:id` + approved listing count from S7). `app/dashboard/buyer/profile/page.tsx` updated to the new import.
- `lib/types.ts` unchanged (seller list reuses `ProductReviewsPage`).
- Server companion (same checkpoint): `review.controller.ts` `listSellerReviews` (own products only via `productId $in`; optional `productId` must be theirs → 404 otherwise, invalid → 400; optional rating; excludes removed; buyer/product summaries; pagination) mounted at `GET /api/reviews/seller` (seller-guarded) in `review.routes.ts`; README updated.
- No new dependencies, no new env vars.

History — files changed at C24:

- `components/dashboard/seller-sales.tsx` + `app/dashboard/seller/sales/page.tsx` — sales table (short order id, product link, date, qty, gross, commission, net per line) with top totals cards and pagination from `GET /api/stats/seller/sales`.
- `components/dashboard/seller-earnings.tsx` + `app/dashboard/seller/earnings/page.tsx` — gross/commission/net cards (S16) + 6-month earnings history table (net per month = 90% of that month's gross).
- `lib/types.ts` — `SellerSale`, `SellerSalesPage`.
- Server companion (same checkpoint): `stats.controller.ts` `getSellerSales` (paid order lines scoped to the caller, product lookup, integer-cent gross/commission/net, scoped totals + pagination) mounted at `GET /api/stats/seller/sales` (seller-guarded, zod pagination 400s); README updated.
- No new dependencies, no new env vars.

History — files changed at C23:

- `components/dashboard/seller-products.tsx` + `app/dashboard/seller/products/page.tsx` — management table (thumbnail+name, category name, effective price, sales, rating, status badge, date) from S10 `GET /api/products/me` with status filter + pagination; **rejection banner** listing rejected products with reasons (plus row-level reason); public-view action, edit route, **archive via confirm dialog** (soft delete); skeleton/error/empty states.
- `components/dashboard/seller-product-edit.tsx` + `app/dashboard/seller/products/[id]/edit/page.tsx` — edit form prefilled from `GET /api/products/me/:id` (all fields, category select, price/discount validation, tags, fileType); previews: existing URLs removable + new uploads appended via ImgBB proxy; optional **replacement product file** via direct private-Blob upload (otherwise current file/size kept); prominent notice that saving returns the product to **pending** (server-enforced); archived products render a locked notice instead of the form.
- `lib/types.ts` — `SellerProduct`, `SellerProductsPage`.
- No new dependencies, no new env vars, no server changes.

History — files changed at C22:

- `components/dashboard/seller-add-product.tsx` + `app/dashboard/seller/products/add/page.tsx` — full add-product form inside the C8 seller guard: name/short+full description, S8 category `<select>` (public active list), price + optional discount (client `discount < price` check mirrors server), comma tags, fileType (auto-filled from the file extension), **product file** (required, ≤100MB, empty rejected) uploaded **directly to private Vercel Blob** via `@vercel/blob/client` `upload()` with `handleUploadUrl` = S10 passthrough + Bearer header and progress reporting; **previews** (≤10, C6 compression → S7 ImgBB proxy on submit). Submit sequence: previews → Blob file → `POST /api/products` (server forces `pending`); staged progress text; if create fails after the Blob upload the pathname is retained so retry skips re-upload. Success → toast + seller overview.
- `lib/api.ts` — `getBearerToken()` export (for the Blob SDK header).
- `package.json`/`package-lock.json` — added `@vercel/blob` (client SDK; browser bundle uses `/client` entry only — read-write token stays server-side).
- No new env vars.

History — files changed at C21:

- `components/dashboard/seller-overview.tsx` + `app/dashboard/seller/page.tsx` — seller overview inside the C8 seller guard: 4 stat cards (products total+approved/pending subtext, units sold, net earnings with gross/commission subtext, weighted avg rating), products-by-status list, **Recharts** composed chart (units bars + gross line, dual axes, currency tooltip) over the S16 zero-filled 6-month series, top-5 best sellers, quick actions to Add/My Products/Sales/Earnings (C22–C24 routes). All figures from `GET /api/stats/seller` — no dummy/client-computed stats. Loading/error states included.
- `lib/types.ts` — `SellerStats`.
- No new dependencies (recharts was installed at C2), no new env vars.

History — files changed at C20:

- `components/dashboard/buyer-reviews.tsx` + `app/dashboard/buyer/reviews/page.tsx` — own reviews from S15 `GET /api/reviews/me` (product link, stars, comment, date; admin-removed flagged with reason and locked from editing but still deletable), inline edit (shared `StarInput`/`StarsRow` now exported from `product-reviews.tsx`) + confirm-dialog delete, pagination, skeleton/error/empty states; mutations invalidate reviews + buyer-stats caches.
- `components/dashboard/buyer-profile.tsx` + `app/dashboard/buyer/profile/page.tsx` — name/phone/bio form + photo (selected file → C6 `compressProfileImage` → S7 ImgBB proxy multipart → `PATCH /api/users/me`; remove-photo sends `image: ""` which the server clears). Email/role/status shown as locked read-only fields. Prefill once per user from the C8 DB profile; `retry()` refreshes the shell after save.
- No new dependencies, no new env vars. (S15 `/me` CRUD and S7 whitelist/proxy were live-verified at S15/S7/C6.)

History — files changed at C19:

- `components/dashboard/buyer-purchases.tsx` + `app/dashboard/buyer/purchases/page.tsx` — purchases table (short order id + date, product names, total, payment/order status badges) from S13 `GET /api/orders` with pagination; **detail dialog** (fresh `GET /api/orders/:id`: line items with per-item totals, subtotal/discount/total, both statuses, placed/paid dates, gateway `transactionId`) with **per-item Download buttons for paid orders**; loading/error/empty states.
- `lib/api.ts` — `downloadAuthenticatedFile(path, fallbackName)`: Bearer-authed fetch → blob → temporary object URL anchor download (server `Content-Disposition` filename wins; JSON error envelopes become `ApiError`). No token/public Blob URL ever reaches the browser.
- `lib/types.ts` — `Order.transactionId` (additive).
- Server (same checkpoint, `pixelmart-server`): `order.controller.ts` `toOrderResponses` now includes the latest **paid** Payment's `transactionId` per order (one batched query; null when unpaid) — additive DTO change, verified live.
- No new dependencies, no new env vars.

History — files changed at C18:

- `components/dashboard/buyer-overview.tsx` + `app/dashboard/buyer/page.tsx` — buyer overview inside the C8 guards: greeting from the DB profile, 4 stat cards (purchases / total spent / downloadable products / reviews written) and recent-purchases list (products, date, short order id, payment+order status badges, total), all rendered from S16 `GET /api/stats/buyer` (recent purchases reuse the S13 DTO). Loading skeletons, error card with retry, empty state with Explore CTA. "View all purchases" links to C19's page (404 until C19, expected).
- `lib/types.ts` — `BuyerStats`.
- No new dependencies, no new env vars.

History — files changed at C17:

- `components/seller/become-seller.tsx` + `app/(public)/become-seller/page.tsx` — protected page wrapped in `AuthProfileProvider` (C8/checkout pattern): pending skeleton, resolved guest → `/login?returnTo=/become-seller`, blocked card, admin notice; buyer states from `GET /api/seller-applications/me`: **pending** → under-review card (store + submitted date), **approved** (or already seller role) → approved card + seller-dashboard CTA, **rejected** → reason alert + form prefilled for re-apply, **none** → store name/description form (client validation mirrors S9 zod limits; account email shown as the contact). Submit posts S9 `POST /api/seller-applications`; server errors (incl. duplicate-pending 409) surface inline + toast.
- `app/(public)/sellers/[id]/page.tsx` — server-rendered public profile: S7 seller DTO (avatar/initials, verified badge, bio, approved-product count, member-since), approved-products grid via S12 `sellerId` filter with category names (pending decoy verified absent); unknown seller → global not-found UI, API-down → error card. This resolves the seller links shipped at C13.
- `lib/types.ts` — `PublicSellerProfile`, `SellerApplication`.
- No new dependencies, no new env vars. Note: the S9 schema has no contact/phone field, so the form shows the account email as contact rather than inventing a dropped field (revisit only with an S9 schema change).

History — files changed at C16:

- `components/reviews/product-reviews.tsx` (new) — verified reviews section: paginated public list (`GET /api/reviews/product/:id`, buyer avatar/name/stars/date/comment, skeleton/error/empty states); write form (star picker + comment) shown only to signed-in buyers who haven't reviewed — guests get a sign-in prompt (`returnTo` to the product), the seller gets an own-product notice, non-buyer roles and already-reviewed buyers get their state instead (own review card with inline edit + **confirm-dialog delete**). Server messages (paid-only 403, duplicate 409, removed 409) surface inline + toast. Mutations invalidate the reviews queries and `router.refresh()` so the server-rendered rating summary updates.
- `app/(public)/products/[id]/page.tsx` — adds the full-width "Verified reviews" card with `<ProductReviews>`; summary card's placeholder note/disabled button replaced (rating summary itself unchanged).
- `lib/types.ts` — `ReviewBuyer`, `ProductReview`, `ProductReviewsPage` (S15 DTO mirror).
- No new dependencies (Dialog/Textarea primitives already present), no new env vars.

History — files changed at C15:

- `components/cart/checkout-page.tsx` — Stripe flow: Place order now (1) creates the order via S13, (2) clears the cart, (3) creates the S14 checkout session and redirects the browser to the hosted Stripe URL. If session creation fails after the order exists, a **Retry payment** card targets that same order (no duplicate); if order creation itself fails, the inline alert + intact cart behavior from C14 is unchanged.
- `components/cart/payment-result.tsx` (new) — shared success/cancelled result logic: reads only `orderId` (the `session_id` redirect param is deliberately ignored as proof), polls `GET /api/orders/:id` every 3s while `paymentStatus === "pending"`, then renders by **server** state: paid → "Payment confirmed" + itemized totals + View purchases (`/dashboard/buyer/purchases`, arrives C19 — link 404s until then, expected mid-plan); success+pending → "Confirming your payment…" graceful state with manual recheck; cancelled/failed → retry-payment button (new S14 session for the same order → redirect) + error surfacing. Signed-out → sign-in prompt preserving the result URL as `returnTo`; missing `orderId` → missing-reference card.
- `app/(public)/checkout/success/page.tsx` + `cancelled/page.tsx` — server wrappers reading `searchParams` (Next 16 Promise prop, like `/login`) and passing `orderId` down.
- `lib/types.ts` — `CheckoutSession` response type.
- No new dependencies, no new env vars. (Hosted redirect flow needs no publishable key client-side.)

History — files changed at C14:

- `lib/cart.tsx` (client) — cart store: module-level external store + React context (`CartProvider`/`useCart`), backed by localStorage (`pixelmart-cart-v1`, sanitized on read); `useSyncExternalStore` hydration-safe (server snapshot empty, `hydrated` flag) so no SSR mismatch; add dedupes by productId (quantity capped 99), `setQuantity` (0 removes), `removeItem`, `clearCart`; `cartTotals` in integer cents + `effectiveCartPrice` + `formatMoney` helpers. Guest-allowed.
- `components/providers.tsx` — wraps the app in `CartProvider`.
- `components/cart/cart-page.tsx` + `app/(public)/cart/page.tsx` — cart lines (thumbnail/name-link/unit price/qty stepper/remove/line total), summary card (subtotal − discount = total, "prices revalidated at checkout" note), clear-cart, skeleton while hydrating, guest-friendly empty state.
- `components/cart/checkout-page.tsx` + `app/(public)/checkout/page.tsx` — protected checkout wrapped in `AuthProfileProvider` (C8 pattern): pending → skeleton (never a login flash on reload), resolved guest → single-flight redirect `/login?returnTo=/checkout`, blocked → blocked card, profile error → retry, non-buyer → buyer-only notice; buyer sees items + summary, **Place order** posts `{items:[{productId,quantity}]}` to S13 `POST /api/orders`; success shows the server-confirmed order (id, subtotal/discount/total, payment status — payment itself is C15/S14) and clears the cart; server revalidation `ApiError` messages surface in an inline alert + toast with the cart preserved.
- `components/product/buy-actions.tsx` — rewritten for C14: takes a cart snapshot item; Add to Cart works for guests (toast confirm), Buy Now adds and routes to `/checkout` (guest-safe via the checkout guard's returnTo). The C13 guest→login-on-product gate is superseded by guest-allowed cart.
- `components/product/card-add-to-cart.tsx` (new) + `components/product/product-card.tsx` — compact add-to-cart icon button beside View Details on every card.
- `components/layout/public-header.tsx` — cart icon link with count badge (desktop + mobile menu entry).
- `app/(public)/products/[id]/page.tsx` — passes the cart snapshot to `BuyActions`.
- `lib/types.ts` — `CartItem`, `OrderItemProduct`, `OrderItem`, `Order` (S13 DTO mirror).
- No new dependencies, no new env vars.

History — files changed at C13:

- `app/(public)/products/[id]/page.tsx` (server) — fetches the S12 approved-only public detail with `cache: "no-store"`; 404 → `notFound()` (real 404 page), API unreachable → error card with Explore link; `generateMetadata` (product name/description). Renders breadcrumb, gallery, badges (fileType, rating or No-reviews, sold), name, short description, price/discount + % off, buy actions, seller card (avatar/initials → `/sellers/:id` + verified icon), meta grid (file type, formatted file size, updated date, rating), full description + tag badges, and a reviews summary card (avg + stars + count, "verified reviews" note, review button disabled until C16/S15).
- `components/product/product-gallery.tsx` (client) — main `aspect-[4/3]` image + thumbnail tablist (state only, no motion lib), placeholder when no previews.
- `components/product/buy-actions.tsx` (client) — Buy Now / Add to Cart: guest (session resolved) → Sonner info + `/login?returnTo=/products/:id`; signed-in acknowledged via toast (cart/checkout are C14/C15); disabled while session pending.
- No new dependencies.

History — files changed at C12:

- `app/(public)/explore/page.tsx` (server) — metadata `Explore`, Suspense fallback (filter panel + card skeletons) around the client content (needed because it reads `useSearchParams`).
- `components/explore/explore-content.tsx` (client) — URL is the single source of truth (`searchParams`): debounced search draft (400ms, falls back to URL value so back/forward and clear stay in sync without effect-driven state), category select (active categories from S8), min/max price inputs (commit on blur/Enter), rating and fileType selects (current off-list fileType still offered), sort select, page param; every change `router.replace`s the query (`page` reset on filter changes, `pageSize` never sent from the client); TanStack query keyed by the query string with `keepPreviousData` (dimmed grid while fetching); "Showing X–Y of N" live count; pagination with 1/…/current±1/…/last; empty state with Clear filters; error state with retry; pending product excluded by the server (verified).
- No new dependencies. `README`-level docs unchanged (server API already documented at S12).

History — files changed at C11:

- `components/home/home-community.tsx` (client) — Featured creators grid (avatar or initials, name, product count, link to `/sellers/:id`) and latest reviews (4 max per S12 feed; stars, clamped comment, buyer name, linked product), both sharing the `["home"]` TanStack cache key with `HomeDiscovery` (one request), with skeletons and empty states.
- `components/home/ai-recommend.tsx` (client) — AI widget: query input + Recommend button → `POST /api/ai/recommend`; loading state shows ProductCard skeletons + "Thinking…"; results render validated `ProductCard`s with category names (shared `["categories"]` cache); empty result shows the server message; request failures raise a Sonner toast (no broken section). Server re-validates ids, so only real approved products can render.
- `components/home/why-pixelmart.tsx` (server) — 4 reason cards: Reviewed marketplace, Secure payments, Instant downloads, Fair for creators (90/10).
- `components/home/how-it-works.tsx` (server) — numbered 3-step `<ol>`: Explore → Checkout securely → Download instantly.
- `components/home/seller-cta.tsx` (server) — navy CTA banner with Become-a-Seller button → `/become-seller`.
- `app/(public)/page.tsx` — home composition: Hero → HomeDiscovery → AiRecommend → HomeCommunity → WhyPixelMart → HowItWorks → SellerCta.

History — files changed at C10:

- `components/product/product-card.tsx` — `ProductCard`: equal-height flex column, fixed `aspect-[4/3]` cover (`next/image` first image or token-tinted placeholder), discount badge + `$` price with strikethrough original, category name + mono fileType, clamped name linking to `/products/:id`, star rating (or `New` badge when unrated), seller initials+name, hover lift; `ProductCardSkeleton` for loading states. Consumes only the S12 public DTO (no `storageKey` exposure — browser-verified absent from the page).
- `components/home/home-discovery.tsx` — TanStack queries for `/api/home` + `/api/categories` (id→name map); Featured/Trending/Recently Added sections each with heading + View-all link (`/explore`, `?sort=best-selling`, `?sort=recent`), 6-card skeleton grids while pending, per-section empty states, and an error card with retry.
- `app/(public)/page.tsx` — home is now `<Hero />` + `<HomeDiscovery />` (creators/reviews/AI sections arrive at C11).
- `lib/types.ts` — S12 client types: `CategorySummary`, `PublicProduct`, `HomeCreator`, `HomeLatestReview`, `HomeFeeds`.
- `next.config.ts` — `images.remotePatterns` allows ImgBB preview host `i.ibb.co` (https) for card covers.

History — files changed at C9:

- `components/home/hero.tsx` — home hero (client): badge, headline with primary accent span, subcopy, marketplace **search form** (submit → `/explore?search=<encoded>`; empty → `/explore`), popular-search chips (UI Kits/Icons/Templates/Mockups), Explore + Become a Seller CTAs, value-props row, and a 6-tile asset-type collage (UI Kits/Icon Packs/Templates/Fonts/Graphics/Mockups with format labels; staggered offset, hover lift).
- `app/(public)/page.tsx` — template placeholder replaced by `<Hero />` (discovery sections arrive at C10, rest of home at C11).
- Motion approach (found via browser testing): critical text/form/CTAs are intentionally **plain elements** (server-visible, hydration-proof); Framer Motion (`whileInView`, once) animates only the decorative collage, starting from a `y` offset with **no opacity-0 state**, and `useReducedMotion()` disables its transforms. Reason: in the in-app browser (reduced-motion on, rAF-starved), the original all-motion hero never hydrated/interacted (opacity frozen at 0.001, verified against a plain-vs-motion isolation page); the restructured hero hydrates and submits correctly in the same browser while keeping spec'd Framer Motion usage. Dev-mode hydration-mismatch on the collage's reduced-motion transform is confined to that decorative subtree.

History — files changed at C8:

- `components/auth/auth-profile-provider.tsx` — session→DB-profile context: `useSession` pending stays `pending` (skeleton, never a login redirect); resolved session fetches current `GET /api/users/me` (DB role/status, not JWT snapshot) → `ready` profile / `blocked` (403) / `error`; no session → `unauthenticated`. Derived rendering state (no setState-in-effect). Recheck fix: refetch on every pathname change (path-scoped freshness) + context `retry()` for error cards.
- `components/auth/role-guard.tsx` — per-role guard + `GuardSkeleton` + `BlockedScreen`: pending/unauthenticated → skeleton (unauthenticated resolved → `/login?returnTo=<path>`), blocked → blocked screen (Sign out/Home, dashboard content never rendered), error → retry card, wrong role → `/unauthorized`, matching role → children.
- `components/auth/dashboard-auth-shell.tsx` — authenticated dashboard frame inside the provider: full-shell skeleton while pending, login redirect (with `returnTo`) when resolved-unauthenticated, blocked screen, error card; otherwise `DashboardShell` with the DB profile + logout (sign-out → `/login`).
- `app/dashboard/layout.tsx` — now `AuthProfileProvider` + `DashboardAuthShell`. New segment layouts `app/dashboard/{buyer,seller,admin}/layout.tsx` — each wraps children in `RoleGuard` for its role. (No segment pages yet — they arrive C18/C21/C26; routes 404 until then, guards still mount around them.)
- `components/layout/dashboard-shell.tsx` — nav groups now filtered by the signed-in user's role (Overview + own workspace only; all groups only in guest preview).
- `components/layout/public-header.tsx` — session-wired: internal `useSession` drives Dashboard-by-role + Logout (sign-out → home) when no props are passed; pulse placeholder while pending. Display role comes from the BA session (fresh DB-backed); authorization decisions remain server/DB-based in guards.
- `components/layout/types.ts` — `ShellUser` gains optional `image`.
- Temporary placeholder dashboard pages used **only** for browser testing were deleted before commit (not part of this change).

History — files changed at C7:

- `components/auth/login-form.tsx` — login client form: email/password (zod email format + required password, field errors + banner + toasts, submit spinner), **Google button** (`signIn.social` → accounts.google.com; callback = sanitized `returnTo` or `/login`, where the session effect then resolves the role dashboard), **no forgot-password link** (per brief). Session-aware destinations: already-signed-in visits (reload/Google callback) show a `Checking your session...` state while resolving, then redirect — `returnTo` wins when present, otherwise current DB role from `GET /api/users/me` (never the JWT snapshot) maps buyer/seller/admin → `/dashboard/<role>`; blocked accounts (403 from `/me`) are signed out with an explanatory error. `returnTo` is sanitized to same-site absolute paths only (rejects `//host`, backslashes, absolute URLs, and login/register loops). Single-flight redirect guard prevents double navigation.
- `app/(public)/login/page.tsx` — server page wrapper: `metadata.title = "Sign in"`, reads `searchParams.returnTo` server-side (Next 16 Promise prop) and passes it to the form — avoiding `useSearchParams` CSR-bailout so the form shell server-renders (route is dynamic `ƒ`).
- Owner gate resolved: `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` name-verified present in client `.env.local` (values never printed); C5's conditional Google provider therefore activates, and the live harness confirmed initiation redirects to `accounts.google.com` with a `client_id`.

History — files changed at C6:

- `app/(public)/register/page.tsx` — registration page (client, in public layout): name/email/profile-photo/password/confirm-password; zod schema (password ≥6 chars + ≥1 uppercase + ≥1 lowercase, confirm match); per-field errors with `aria-invalid`/`aria-describedby` + form banner + Sonner toasts; submit flow = `signUp.email` → (optional photo) ImgBB proxy upload → `PATCH /api/users/me {image}` → success card with **Continue to sign in** link (photo failure after account creation degrades to a warning toast + success still shown). **No role selector** (server defaults buyer/active, `input:false`). Duplicate-email errors map onto the email field.
- `lib/image-compression.ts` — client-side profile-photo compression (D5): ≤1MB jpeg/png/webp pass through; otherwise canvas-resize to ≤1024×1024 + JPEG q0.85 (white matte); rejects non-images and >15MB originals before decode. Compressed output is always ≪ the server's 4MB limit.
- `lib/auth.ts` — one-line alignment: `emailAndPassword.minPasswordLength: 6` so the plan's ≥6-char rule (C6 zod) and the server agree (Better Auth otherwise defaults to 8 and would reject compliant 6–7 char passwords).

History — files changed at C5:

- `lib/auth.ts` — Better Auth server instance (server-only): `mongodbAdapter` over a `globalThis`-cached `MongoClient` (db name from the URI path, falling back to Mongoose's default `test` when the URI has none, so auth collections and S5 mirror models share one DB); `emailAndPassword.enabled`; **JWT plugin** `jwt()`; `user.additionalFields` **role** (default `buyer`) / **status** (default `active`), both `input:false` (users can never self-assign); Google provider included **only when** `GOOGLE_CLIENT_ID`+`GOOGLE_CLIENT_SECRET` are both set (activates at C7 gate; login UI is C7). Secret/baseURL from `BETTER_AUTH_SECRET`/`BETTER_AUTH_URL`.
- `app/api/auth/[...all]/route.ts` — `toNextJsHandler(auth.handler)` GET/POST (dynamic route in build output).
- `lib/auth-client.ts` — upgraded from the C4 stub: `createAuthClient({ plugins: [jwtClient()] })` (mirrors server JWT plugin; exports `useSession/signIn/signOut/signUp` as before).
- `lib/api.ts` — `getAuthToken()` completed: tries auth-client token actions (`getToken`/`token`, defensively typed), then falls back to same-origin `GET /api/auth/token` with session cookie; handles `{token}` and `{data:{token}}` shapes; any failure → `null`.
- `package.json` / `package-lock.json` — added `mongodb` ^7.10.1 (driver required by Better Auth's MongoDB adapter). `better-auth` itself was already installed at C2.

History — files changed at C4:

- `lib/api.ts` — typed API layer: `API_BASE_URL` from `NEXT_PUBLIC_API_URL` (trailing slashes stripped), `apiRequest<T>` + `apiGet/apiPost/apiPatch/apiPut/apiDelete`, `ApiError` (status/message/data, server `{success:false,message}` shape parsed), Bearer token resolved from the auth client (explicit `token` option overrides), plain-object bodies JSON-encoded with `Content-Type`, FormData/Blob/URLSearchParams/string passed raw, network failures wrapped as `ApiError(0, …)` without internal detail.
- `lib/auth-client.ts` — **minimal** Better Auth browser client (`createAuthClient({})`, exports `useSession/signIn/signOut/signUp`) so `lib/api.ts` can source tokens from it. JWT-plugin client config to fetch tokens (`getToken`, resolved defensively in `lib/api.ts`) is completed at C5; until then requests go out unauthenticated (public endpoints only exist from S12/C9+ anyway).
- `lib/types.ts` — shared types: role/status/product/payment/order/application unions (mirroring S5 enums), `ApiSuccess/ApiErrorBody/ApiResponse<T>`, `Paginated<T>` (S12 shape), `UserSummary`, `SellerSummary`. (`lib/.gitkeep` removed.)
- `components/providers.tsx` — client `Providers`: existing `ThemeProvider` + TanStack `QueryClientProvider` (per-session `useState` QueryClient, `staleTime 60s`, `retry 1`) + Sonner `Toaster` (theme-aware via `next-themes`, `top-right`, richColors, close button).
- `app/layout.tsx` — root now wraps children in `<Providers>` instead of `ThemeProvider` directly (fonts/metadata unchanged).
- `app/loading.tsx` — global skeleton loading UI (title bars + 6 aspect-[4/3] card skeletons, `aria-busy`).
- `app/error.tsx` — global error boundary using the **Next 16 `retry` prop** (per `node_modules/next/dist/docs/app/api-reference/file-conventions/error.md`; the legacy `reset` name is gone): logs the error, shows generic message + optional digest (never raw server error copy), Try again (`retry()`) + Go home.
- `app/not-found.tsx` — global 404 with Home/Explore actions.
- `app/(public)/unauthorized/page.tsx` — `/unauthorized` page (ShieldAlert, Sign in/Home actions) for C8 wrong-role guards to target; prerendered under the public layout.

History — files changed at C3:

- `components/layout/types.ts` — `ShellUser`/role types + `roleDashboardHref` (buyer/seller/admin → `/dashboard/<role>`). Session wiring lands at C5/C8; shells default to guest.
- `components/layout/logo.tsx` — PixelMart wordmark (primary-token icon tile + `Pixel`/`Mart` wordmark).
- `components/layout/public-header.tsx` — sticky solid-card Navbar (`"use client"` for mobile menu + active-link state): logo, Home/Explore/Become a Seller, guest Login/Register **or** (when a user is passed later) name + Dashboard-by-role + Logout (Logout shown only when an `onLogout` handler is supplied), mobile menu with the same links/auth.
- `components/layout/public-footer.tsx` — navy footer: brand + description + X-brand social icon (inline SVG; lucide has no brand icons), Quick Links, Company (About/Contact/Privacy/Terms), contact email, copyright bar with Privacy/Terms links.
- `components/layout/dashboard-shell.tsx` — responsive dashboard shell (`"use client"`): 264px sidebar (desktop fixed; mobile slide-over with overlay), workspace nav groups (Overview/Buyer/Seller/Admin with planned C18–C29 hrefs), sticky topbar with pathname-derived page title, profile block (initials avatar + role, or Sign in in guest mode) with optional Logout.
- `app/(public)/layout.tsx` — public route-group layout (header/main/footer). `app/dashboard/layout.tsx` — wraps children in `DashboardShell` (no dashboard page yet; pages arrive C18+).
- `app/(public)/page.tsx` — existing home placeholder moved from `app/page.tsx` (deleted) into the public group, content unchanged except container sizing (real hero is C9).
- `app/(public)/{about,contact,privacy,terms}/page.tsx` — static pages with `metadata` titles (feature cards on About/Contact via shadcn Card; prose sections on Privacy/Terms).
- `app/layout.tsx` — root `metadata` added (default title `PixelMart — Digital Marketplace`, `%s | PixelMart` template, description). Full SEO polish remains C30.

History — files changed at C2:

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

## Tests + results (C30)

- `npm run typecheck` — exit 0. `npm run lint` — exit 0. `npm run build` — exit 0 (production build, all routes).
- Env audit: `git ls-files` shows only `.env.example` (no secret env file tracked); source grep for `MONGODB_URI|BETTER_AUTH_SECRET|IMGBB_API_KEY|STRIPE_SECRET|STRIPE_WEBHOOK|BLOB_READ_WRITE_TOKEN|GEMINI_API_KEY` finds only server-only `lib/auth.ts` reads — nothing client-side.
- Production smoke (temp script, deleted after; built client + built API): **65/65 PASS** — all 30 planned routes (public, guest pages, plus every buyer/seller/admin page as guard shells) fetched **twice** each (load + reload) with 200 and no error UI; home renders OG/Twitter metadata; unknown product and seller ids render the not-found UI. One transient Atlas connection failure occurred on a server boot during this step; an immediate retry connected (health 200) — recorded as a known flake, not a code change.
- Known limit: per-role browser sessions (login → dashboard → refresh) were browser-verified at C8 and the guards behave as shells above; a final owner pass on the deployed URLs is recommended.

History — C29 tests:

- Client `npm run typecheck`/`lint`/`build` — exit 0 (both routes in the table). Server `npx tsc --noEmit && npm run build` — exit 0.
- Live check (temp script, deleted after; staged admin + buyer, seeded paid/pending payments + a review, built servers): **16/16 PASS** — payments list with order summary; the row exposes exactly the safe fields (no secrets/session internals); transaction search (2); paid filter; invalid status 400; buyer 403; unauthenticated 401; reviews comment search (1); remove without reason 400; remove with reason 200; product rating recomputed to 0/0; removed review stays flagged for admins; both routes serve; cleanup verified.

History — C28 tests:

- Client `npm run typecheck`/`lint`/`build` — exit 0 (both routes in the table). Server `npx tsc --noEmit && npm run build` — exit 0.
- Live check (temp script, deleted after; staged admin + buyer with paid/pending orders, built servers): **16/16 PASS** — admin list with buyer summaries + paid transaction id; search by order id (1); search by buyer email (2); status filter; combined status+search; invalid status/page 400; detail 200 with buyer+tx / unknown 404; buyer 403; unauthenticated 401; both routes serve; cleanup verified.

History — C27 tests:

- `npm run typecheck` — exit 0. `npm run lint` — exit 0. `npm run build` — exit 0; both admin routes in the table.
- Live smoke: built client serves `/dashboard/admin/users` and `/dashboard/admin/seller-applications` with 200 (guard shells). The endpoints these pages call were live-verified at S7 (29/29 users/admin incl. last-admin guard) and S9 (27/27 applications incl. transactional approve); DOM interaction not driven headlessly (known limit).

History — C26 tests:

- `npm run typecheck` — exit 0. `npm run lint` — exit 0 (one unused `Legend` import found and fixed). `npm run build` — exit 0; `/dashboard/admin` in route table.
- Live smoke: built client serves `/dashboard/admin` 200 (guard shell). S16 admin figures were live-verified with baseline deltas at S16 (21/21); chart rendering is client-side Recharts (compile-verified, DOM not observed headlessly — known limit).

History — C25 tests:

- Client `npm run typecheck`/`lint`/`build` — exit 0 (all three routes in the table). Server `npx tsc --noEmit && npm run build` — exit 0 (after fixing an `$in` typing error).
- Live check (temp script, deleted after; seeded own/other products + reviews incl. removed, built servers): **14 PASS, 1 explained** — own live reviews only (3; other seller's and removed excluded), product/rating filters, pagination, other-seller product filter 404, invalid ids/rating 400, unauthenticated 401, all three routes serve, cleanup verified. The single "fail" asserted every row has an embedded buyer, but the seeded reviews referenced a nonexistent buyer id, so the DTO correctly returned `buyer: null` (product summary present) — a harness artifact, not a defect.

History — C24 tests:

- Client `npm run typecheck`/`lint`/`build` — all exit 0 (both routes in the table). Server `npx tsc --noEmit && npm run build` — exit 0.
- Live check (temp script, deleted after; seeded paid/pending orders incl. another seller's line, built servers): **12/12 PASS** — only own paid lines (3; pending + other-seller excluded), totals units 4 / gross $102 / commission $10.20 / net $91.80, line math ($60 → $6 → $54), product summaries, pagination (page 2 size 2), invalid page 400, unauthenticated 401, both routes serve, cleanup verified. DOM not driven headlessly (known limit).

History — C23 tests:

- `npm run typecheck` — exit 0 (after fixing a closure-narrowing error on the guarded product). `npm run lint` — exit 0. `npm run build` — exit 0; both routes in the table.
- Live sequence check (temp script, deleted after; built servers, staged seller): **10/10 PASS** — create pending → DB-approve → my-list/detail → **PATCH edit returns it to pending with new price/discount applied** → archive → edit-archived 400; both dashboard routes serve 200; cleanup verified. (Seller endpoints themselves were live-verified at S10; DOM not driven headlessly — known limit.)

History — C22 tests:

- `npm run typecheck` — exit 0. `npm run lint` — exit 0. `npm run build` — exit 0; `/dashboard/seller/products/add` in route table.
- Live sequence check (temp script, deleted after; built servers, staged seller): **7/7 PASS** — replicating the form's exact network flow: SDK `upload()` through our `/api/uploads/blob-token` passthrough with the seller Bearer token (pathname confined to `products/<sellerId>/…`, real private blob written then deleted in cleanup), ImgBB preview proxy 200, `POST /api/products` → **201 pending** with the uploaded storageKey, add-product route serves, cleanup verified. (One more tiny test preview now sits on the owner's ImgBB account, as at S7/C6.) Browser DOM submission itself not driven headlessly (known limit); each leg plus the page compile/route are verified.

History — C21 tests:

- `npm run typecheck` — exit 0. `npm run lint` — exit 0. `npm run build` — exit 0 (**build milestone**); `/dashboard/seller` in route table.
- Live smoke: built client serves `/dashboard/seller` 200 (guard shell). S16 seller figures live-verified exact at S16 (21/21); chart rendering is client-side Recharts (compile-verified; DOM observation not driven headlessly — known limit).

History — C20 tests:

- `npm run typecheck` — exit 0. `npm run lint` — exit 0. `npm run build` — exit 0; both buyer routes in the route table.
- Live smoke (built client): `/dashboard/buyer/reviews` and `/dashboard/buyer/profile` both respond 200 (guard shells). DOM interaction not driven headlessly (known limit); underlying endpoints live-verified at S15 (36/36), S7 (29/29), C6 (14/14).

History — C19 tests:

- Client `npm run typecheck` — exit 0. `npm run lint` — exit 0 (two unused-import warnings found and fixed). `npm run build` — exit 0; `/dashboard/buyer/purchases` in route table. Server `npx tsc --noEmit && npm run build` — exit 0.
- Live check (temp script, deleted after; built servers, seeded paid+pending orders/payments, cleaned up): **6/6 PASS** — order list + detail expose the paid `transactionId`, pending order reads `null`, purchases route serves (guard shell), cleanup verified. The S15 byte-stream itself was verified 36/36 at S15; the browser object-URL save is compile-verified (same known headless-DOM limit).

History — C18 tests:

- `npm run typecheck` — exit 0. `npm run lint` — exit 0. `npm run build` — exit 0; `/dashboard/buyer` route present.
- The S16 buyer-stats endpoint was live-verified 21/21 at S16 (exact figures incl. recent-purchases ordering). DOM interaction not driven headlessly this session — same known limit as C14–C17; the C8 guard + reload behavior under this page was browser-verified at C8.

History — C17 tests:

- `npm run typecheck` — exit 0. `npm run lint` — exit 0. `npm run build` — exit 0; `/become-seller` static, `/sellers/[id]` dynamic (ƒ).
- Live smoke (temp script, deleted after; built servers, seeded promoted seller + approved/pending products, cleaned up): **8 PASS** — health; seller signup; `/sellers/:id` 200 rendering name/bio, the approved product card, pending decoy **absent**; `/become-seller` 200 with guard-pending skeleton. 2 checks failed on harness artifacts, verified by direct re-probe: (1) raw-HTML substring for the count line fails because React SSR inserts `<!-- -->` text separators between interpolated values (rendered text is correct); (2) unknown-seller URL returns HTTP **200 with the not-found UI** ("Seller not found" title) — Next streaming sends 200 before `notFound()` renders; identical behavior confirmed on the pre-existing C13 product page in this environment, so not a C17 regression.
- DOM interaction (form submit/status transitions in a real browser session) not driven headlessly; S9 endpoints were live-verified 27/27 at S9.

History — C16 tests:

- `npm run typecheck` — exit 0. `npm run lint` — exit 0 (one unused `Button` import warning found and fixed). `npm run build` — exit 0.
- The S15 endpoints this UI calls were live-verified 36/36 at S15 (create/edit/delete/duplicate/paid-gating/recompute). DOM interaction (star form submit, edit, delete dialog) was not driven headlessly this session — same known limit as C14/C15; recommend a browser pass when C19/C20 reuse this furniture.

History — C15 tests:

- `npm run typecheck` — exit 0. `npm run lint` — exit 0 (one unused-import warning found and fixed). `npm run build` — exit 0; `/checkout/success` + `/checkout/cancelled` are dynamic (ƒ) routes.
- Route smoke (temp script, deleted after; built client + built API): **6/6 PASS** — health 200; success page with a fake `session_id` renders the session-pending skeleton (SSR never shows "paid" from redirect params); cancelled page without `orderId` renders the missing-reference state; `/checkout` 200.
- Known limit: the full browser redirect (Stripe hosted page → webhook → success poll) was not driven headlessly this session — each leg is verified separately: session creation + webhook transition + replay at S14 (17/17, real test-mode session created), result-page rendering/polling logic compile- + smoke-verified here. Recommended manual check: pay with `4242 4242 4242 4242` via `stripe listen --forward-to localhost:5000/api/payments/webhook`.

History — C14 tests:

- `npm run typecheck` — exit 0. `npm run lint` — exit 0. `npm run build` — exit 0 (extra check beyond the C14 gate); route table includes static `/cart` and `/checkout`.
- Cart store test (temp script outside repo, deleted after; real `lib/cart.tsx` store driven via captured provider actions against a localStorage stub): **8/8 PASS** — dedupe merge (A qty 2 + B qty 1), 99-cap, `setQuantity` update + 0=remove, remove/clear persistence, totals 170/40/130 count 3, effective-price rules (valid discount wins; ≥price/negative ignored), money format.
- Route smoke (temp script, deleted after; built client + built API): **8/8 PASS** — health 200; `/`, `/cart`, `/checkout`, `/explore` all 200; header cart link present in SSR; cart/checkout SSR render hydration-safe skeletons (`aria-busy`).
- Known limit: DOM interaction (add-to-cart click → checkout → place order in a real browser session) was **not** driven headlessly this session; the S13 endpoint the checkout posts to was live-verified at S13 (22/22 incl. forged-price recompute), and the cart store + routes are covered above. Browser pass recommended at C15 when Stripe redirect lands.

History — C13 tests:

- `npm run typecheck` — exit 0. `npm run lint` — exit 0. `npm run build` — exit 0; `/products/[id]` dynamic (ƒ).
- Browser-verified (in-app browser, built client + API, DB-seeded approved + pending product then deleted): approved page renders name, browser title `<name> | PixelMart`, short + full (multiline) description, `$60.00`/$80.00 discount pair, seller name + `/sellers/` link, `4.5` rating, file size `2.5 MB`, tags, Updated entry, Buy Now/Add to Cart, Description section (`zip` is displayed uppercase via CSS; the DOM text is lowercase, so a literal-"ZIP" assertion is a harness detail, not a UI bug). Pending product id → **Page not found (404)**. Guest Buy Now → `/login?returnTo=%2Fproducts%2F<id>` (verified). Seed cleaned up; servers stopped.

History — C12 tests: typecheck/lint/build exit 0; browser-verified URL-synced filters/sort/pagination/clear/reload with seeded data.

- `npm run typecheck` — exit 0. `npm run lint` — exit 0 (one unused-var warning found and fixed). `npm run build` — exit 0; `/explore` included in the route table.
- Browser-verified (in-app browser, built client + API, DB-seeded 25 approved products across 2 categories + 1 pending decoy with extreme stats, all deleted afterwards): initial grid `Showing 1–20 of 25` with Next enabled and the **pending decoy absent**; typing `Alpha` debounced to URL `?search=Alpha` → `Showing 1–10 of 10`, Beta items gone, input keeps its value; deep-link `?categoryId=<CatA>&rating=4&sort=price-asc` → `Showing 1–7 of 7`, first card `Alpha Item 04` (cheapest match), select triggers show the chosen category/rating/sort labels; **reload preserves** URL + results + labels; Next → `?page=2`, `Showing 21–25 of 25`, Next disabled/Previous enabled; Clear (on a filtered URL) → empty URL, empty search input, back to 25. No temp files left behind (seed script + json deleted, servers stopped).

History — C11 tests: typecheck/lint/build exit 0; browser-verified creators, exactly-4 reviews (pending excluded) and a live Gemini AI widget card.

- `npm run typecheck` — exit 0. `npm run lint` — exit 0. `npm run build` — exit 0.
- Browser-verified (in-app browser, built client + built API on :5000/:3000, DB-seeded seller/2 approved products/1 pending product/5 reviews with 5 distinct buyers then deleted): creators section shows the seeded seller with product count; reviews show **exactly 4** cards (`C11 Review 2–5`) while the newest review on the **pending** product (`C11 Review 1`) is correctly excluded; Why PixelMart, How It Works, seller CTA, and AI widget headings all present. AI widget submitted "vector icons for mobile apps" → heading `Recommendations for “vector icons for mobile apps”` with the seeded "C11 Vector Icons" product card (real Gemini round-trip through S17, category name resolved).
- First seed attempt failed on the review unique index (my seed reused one buyer for two reviews of the same product) — the intended constraint working; partial seed cleaned and reseeded with distinct buyers. All seeded docs removed afterwards; no blobs were created.

History — C10 tests: typecheck/lint/build exit 0; browser-verified card fields with no `storageKey` exposure.

- `npm run typecheck` — exit 0. `npm run lint` — exit 0. `npm run build` — exit 0.
- Browser-verified (in-app browser, built client + built API, one DB-seeded approved product then deleted): home renders Featured/Trending/Recently Added headings; seeded card shows product name, category name, seller name, `$12.00` with `$24.00` strikethrough, `4.5` rating, View Details — and the page text contains **no** `storageKey` filename (DTO hygiene confirmed end-to-end). Empty-section/skeleton paths are code-verified (seeded product made sections non-empty; earlier empty-DB home rendered empty states during development of C9).
- Known limits: `/products/:id` detail is C13 (card links 404 until then); remote-cover rendering via `next/image` is configured for `i.ibb.co` but was exercised with the placeholder path in this test (seed had no images).

History — C9 tests: typecheck/lint/build exit 0; browser-verified hero render + search routing to `/explore?search=…`.

- `npm run typecheck` — exit 0. `npm run lint` — exit 0. `npm run build` — exit 0 on the final committed tree (routes unchanged; `/` static). Note: an intermediate build accidentally included a temporary motion-test page (PowerShell failed to delete the parenthesised path) — removed with `-LiteralPath` and rebuilt clean; `AGENTS.md` auto-edits from Next were reverted again.
- Browser-verified (in-app browser + dev server, then prod build): hero headline/collage/CTAs render; after the motion restructure the search input/form **hydrate** (`__reactProps` present, headline opacity 1) and submitting `UI Kits term` navigates to `/explore?search=UI+Kits+term` (404 not-found there until C12, expected). The original all-motion version demonstrably failed to hydrate/interact in this browser (isolation page proved plain + framer buttons hydrate but animations freeze under this browser's reduced-motion/rAF conditions; dev log confirmed reduced-motion + a hydration attribute mismatch on the motion collage). Screenshot capture was unavailable (desktop window not visible) — content/DOM checks used instead.

History — C8 tests: typecheck/lint/build exit 0; browser-verified guards per role (direct-nav + refresh, blocked, wrong-role), test data cleaned up.

- `npm run typecheck` — exit 0. `npm run lint` — exit 0. `npm run build` — exit 0 (twice: once with temporary placeholder dashboard pages for browser testing, once on the committed tree — final route table has no `/dashboard/*` pages yet, as expected). Note: Next's CLI auto-edited `AGENTS.md` during build (heading level + upgrade-reminder block); reverted with `git checkout` to keep the C1 verbatim block — future builds may do this again, check `git status` before committing.
- **C8 recheck (follow-up fix commit `fix(client): refetch auth profile on navigation with retry`):** code re-audit found (1) error-card Try again used `router.refresh()`, which cannot re-run the profile effect (unchanged deps) — provider now exposes `retry()` (attempt counter) used by both error cards, browser-verified live (API killed → error card → API restored → Try again reaches the buyer page without reload); (2) profile was fetched once per user, so role/block changes during SPA navigation stayed stale — provider now refetches on every pathname change and only treats a fetch for the current path as ready (skeleton meanwhile); (3) login `returnTo=/dashboard` landed on the page-less index 404 — now falls through to the role dashboard. Owner also set `NEXT_PUBLIC_API_URL` (port 5000) locally, so guards work against the default server port without build-time injection. Final committed-tree typecheck/lint/build all exit 0; test user cleaned up, temporary page removed.
- **Browser-tested (in-app browser, built servers, temporary placeholder pages since removed):** unauthenticated direct nav to `/dashboard/buyer` → `/login?returnTo=%2Fdashboard%2Fbuyer`; buyer login via preserved returnTo → buyer marker, **reload stays** on buyer (no login bounce); buyer direct-nav seller → `/unauthorized` with no seller content; seller login (returnTo) + reload pass; admin login + reload pass, admin→buyer direct nav → `/unauthorized`; blocked-user login → stays on `/login` with blocked message; mid-session block (DB status flip while signed in) + reload → blocked screen, no dashboard content leaked. All 4 test users cleaned up from the DB afterwards.
- Env finding during testing: guards need `NEXT_PUBLIC_API_URL` in the client bundle — without it `/api/users/me` resolves against the Next origin (404) and the guard shows its error state (observed live, then fixed for the test by rebuilding with the env injected). **Owner action:** set `NEXT_PUBLIC_API_URL` in `pixelmart-client/.env.local` to the server origin you run locally (e.g. `http://localhost:5000` for the server default port, no trailing slash) and rebuild/restart the client; production uses the Vercel server domain.

History — C7 tests: typecheck/lint/build exit 0; live harness backend/auth sequence passed (13 PASS + HTML assertion explained by session-pending SSR spinner; Google initiation verified).

- `npm run typecheck` — exit 0. `npm run lint` — exit 0 (after refactoring the session-effect redirect through a pure destination resolver — the direct-call version tripped `react-hooks/set-state-in-effect`). `npm run build` — exit 0; `/login` is dynamic (ƒ, server-read `returnTo`).
- Live harness (temp script outside repo, deleted after; built Next + built API): backend/auth sequence **all PASS** — wrong password 401, correct sign-in 200 + cookie, JWT obtained, `/me` role resolution buyer→seller after DB change (the exact calls the login page makes), blocked user → 403 (page signs out on this), Google initiation → `accounts.google.com` URL with `client_id` (real OAuth consent flow not completed headlessly), cleanup verified. The one harness assertion that "failed" expected form text in prerendered HTML: targeted re-check confirmed SSR intentionally renders the `Checking your session...` spinner (`useSession` pending) — the form appears client-side for guests and signed-in users are redirected instead. No browser DOM interaction was driven.
- Refactor note: first implementation used `useSearchParams` + Suspense (whole form CSR-bailed to fallback); replaced with server-read `searchParams` prop before the final build.

History — C6 tests: typecheck/lint/build exit 0; live sequence harness 14/14 PASS (6-char password, ImgBB photo → stored image, duplicate rejected, cleanup).

- `npm run typecheck` — exit 0 (after replacing unsupported `Button asChild` (Base UI) with `buttonVariants` Link styling). `npm run lint` — exit 0. `npm run build` — exit 0; `/register` prerendered static.
- Live sequence harness (temp script outside repo, deleted after; built Next + built API, replicating the page's exact submit sequence over HTTP — DOM interaction itself was not browser-driven): **14/14 PASS** — `/register` HTML has form labels and no role selector; 6-char upper+lower password accepted end-to-end (validates the `minPasswordLength: 6` alignment); session cookie + JWT fetched; tiny PNG uploaded via proxy; `PATCH /me` image applied and persisted (stored doc matches uploaded URL); duplicate sign-up rejected (page maps it to the email field); throwaway user cleaned up. Photo path used a 1×1 PNG (one more tiny test image now on the owner's ImgBB account, as at S7).
- Compression helper is browser-canvas code — compile-verified only in this harness (no DOM/canvas available headlessly here).

History — C5 tests (milestone build): typecheck/lint/build exit 0; live auth harness 11/11 PASS (ok, sign-up defaults, token, jwks, ObjectId `_id`, cleanup).

- `npm run typecheck` — exit 0. `npm run lint` — exit 0. `npm run build` — exit 0 (C5 is a build milestone); route table includes dynamic `/api/auth/[...all]`. One initial type error in `lib/api.ts` token-narrowing was found and fixed before the passing runs.
- Live runtime harness (temp script outside repo, deleted after; built `next start` on :3000): **11/11 PASS** — `GET /api/auth/ok` 200 `{ok:true}`; sign-up (with `Origin` header, as browsers send) 200 + session cookie + response defaults `buyer`/`active`; `GET /api/auth/token` with session cookie returns a 3-part JWT; `GET /api/auth/jwks` returns keys (real JWKS for S6); stored user doc verified in Mongo (`role buyer`, `status active`); **stored `_id` kind = ObjectId** (resolves the S5 mirror-model risk — `User` ObjectId refs are correct); throwaway user + its session/account docs deleted afterwards (verified count 1). No emails, ids, cookies, tokens, or URIs were printed.
- Learning recorded: Better Auth rejects origin-less POST sign-ups (first harness run without `Origin` failed; browser requests always send Origin, so this is not a product bug).
- Env gate verified by name-presence only (`MONGODB_URI`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` all set in gitignored client `.env.local`); values were never read/printed by the agent. Google OAuth keys state was not asserted (provider is conditional at runtime).

History — C4 tests: typecheck/lint/build exit 0; routes incl. `/unauthorized` static; API helper compile-verified only.

- `npm run typecheck` — exit 0. `npm run lint` — exit 0.
- `npm run build` — exit 0 (extra check beyond the C4 gate, to validate the Next 16 `retry` signature + new routes). Routes: `/`, `/about`, `/contact`, `/privacy`, `/terms`, `/unauthorized` (+ `/_not-found`) all static.
- No live API calls were made at C4: the client has no `.env.local` (`NEXT_PUBLIC_API_URL` unset → base `""`), the auth client has no server/JWT plugin yet (C5), and no data endpoints exist server-side until S6+. The API helper is compile-verified only; first live exercise is C9+/S12 against the real server.

History — C3 tests: typecheck/lint/build exit 0; routes `/`, `/about`, `/contact`, `/privacy`, `/terms` prerendered.

- `npm run typecheck` — exit 0. `npm run lint` — exit 0.
- `npm run build` — exit 0 (run additionally at C3 to prove the route-group move/layouts compile; builds are milestone-gated at C5/C12/C21/C30). Route table: `/`, `/about`, `/contact`, `/privacy`, `/terms` all prerendered static. No `/dashboard/*` route yet (layout only, pages start C18) — expected.
- No dependencies added at C3. No env values needed (shells link to future auth/explore routes but read no session/env).

History — C2 tests: typecheck/lint exit 0; WCAG contrast computed (all main pairs AA except locked primary white-on-`#7563ED` at 4.41:1, documented).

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

- C5 gate resolved: owner set client `.env.local` `MONGODB_URI` + `BETTER_AUTH_SECRET` + `BETTER_AUTH_URL` (names verified present, values never printed/read by the agent). Auth server code reads them server-side only; `lib/auth.ts` must never be imported by client components.
- Resolved at C7: owner added client `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` (name-verified present; Google initiation live-verified). Production still needs the prod callback `https://<client-domain>/api/auth/callback/google` added in Google Console + envs set on Vercel (C30 checklist).
- Upcoming gates (see `ENV_SETUP.md`): S17 `GEMINI_API_KEY` resolved at S17; **next gate: S14 ⚠️ `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET`** in server `.env` (owner, never in chat). S10 Blob token resolved at S10.
- ⚠️ **Owner action (found at C8):** add `NEXT_PUBLIC_API_URL=http://localhost:5000` (or your server port, no trailing slash) to `pixelmart-client/.env.local`, then rebuild/restart the client — without it the C8 guards' `/api/users/me` calls resolve against the Next origin and dashboard routes show the guard error state (public pages unaffected).

## Known issues

- Server repo discrepancy: master plan §1 audited `pixelmart-server/` as not-a-git-repo, but it is now a repo with one placeholder commit `9cc9d71 first commit` (3 empty files) and remote `sarkerCode/pixelmart-server`. Recorded here; S1 still owns real server init (Express+TS, health endpoint, `.gitignore`).
- **Until S1 adds a server `.gitignore`, do not create `pixelmart-server/.env`** — it would not be ignored by git.
- Resolved at C2: Inter replaces Geist Sans (Geist Mono kept); Plan-3 tokens replace shadcn defaults. Two derived shades (light muted-fg `#696E82`, dark primary-hover `#C9C1FF`) deviate from raw plan hexes solely to pass AA — see `globals.css` comments + Tests above. Locked light primary `#7563ED` kept exact at 4.41:1 with white text (see Tests).
- C3 shell limits (expected mid-plan): Navbar/dashboard renders guest mode until C5 session + C8 guards wire `ShellUser`/`onLogout`; dashboard nav currently shows **all** workspace groups (C8 filters by role); links to `/explore`, `/become-seller`, `/login`, `/register`, and `/dashboard/*` 404 until their owning steps (C12/C17/C7/C6/C18+); home is still the template placeholder inside the public layout (hero is C9); Contact page is static `mailto:` cards (no form backend exists in the plan); admin navy sidebar styling arrives with the admin shell work at C26 (generic shell uses `bg-sidebar` tokens). Known issue carried from C2: light primary `#7563ED` at 4.41:1 with white text (locked token kept exact).
- C4 limits (expected mid-plan): `lib/api.ts` is compile-verified only (no live calls until C9+/S12; `NEXT_PUBLIC_API_URL` unset locally); auth Bearer resolves `null` until the C5 JWT plugin client + S6 server verification land; `/unauthorized` exists but nothing routes to it until C8 guards.
- C6 limits (expected mid-plan): Better Auth sign-up auto-creates a session cookie, but the success screen still routes to `/login` per spec and the public header stays guest-mode until C7/C8 wire `useSession` into the shells; `/login` itself lands at C7 (links 404 until then); photo compression is compile-verified only (no canvas in the headless harness).
- C7 limits (expected mid-plan): `/api/auth/token` + `/me` role resolution were exercised over HTTP exactly as the page does, but DOM interaction (typing, Google consent screens) was not browser-driven; the public header still renders guest mode until session wiring in shells lands with C8 guards; login SSR shows the session-check spinner (form appears after the client session resolves) — by design, signed-in visitors redirect instead.
- C8 limits (expected mid-plan): segment layouts exist but their pages arrive at C18/C21/C26 (`/dashboard/*` 404s until then; guards mount around the 404 too); dashboard nav groups are role-filtered now; header display role comes from the BA session while guard authorization always uses current DB state via `/api/users/me`; requires `NEXT_PUBLIC_API_URL` in the client bundle (see Env needs). Next.js build may auto-edit `AGENTS.md` (agent-upgrade block) — revert before committing (done at C8).
- C9 limits (expected mid-plan): `/explore` target 404s until C12 (search routing itself verified); hero collage is illustrative asset-type tiles (real product imagery arrives with C10 cards/feeds); framer-motion animations are frozen in the in-app test browser (reduced-motion/rAF) — collage starts visible (y-offset only, no opacity-0) so content never depends on animation running.
- Resolved at C5: S5's User-mirror `_id: ObjectId` assumption is **correct** — Better Auth's Mongo adapter stores ObjectId-kind `_id`s (verified live). Google provider is env-conditional (activates when OAuth keys are set at C7; login button/UI is C7, registration page is C6). `lib/api.ts` token fetch is implemented (client actions + `/api/auth/token` fallback) but not yet exercised against Express — first real test is S6 with a live JWT.
- npm ERESOLVE peer warnings during C2 install (eslint 10 template vs Next plugin peers) — lint/typecheck pass; revisit only if a future install fails.

## Handoff

- Exact commit message: `docs(client): finalize readme and production readiness`
- `Git committed: YES` — owner instruction ("commit and continue") overrides the plan's default never-commit handoff; hashes in `git log`. Real `.env` files were never staged (gitignored).
- Next step: none planned in the master plan — owner deployment (Vercel × 2 + env checklist) is the remaining work.
