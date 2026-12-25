# Night mode (dark theme) — step-by-step process guide

**Status: DONE (2026-12-25)** — one-click toggle implemented, verified locally + on
production, deployed. Commit: `2fa03eb` `feat(client): add one-click night mode toggle`
(+ docs commit recording it). This file exists so any future agent/session can
resume or extend the work without reverse-engineering: if a session ends
mid-job, start at [Resume checklist](#resume-checklist-if-a-session-ended-mid-job).

Owner request (2026-12-25): "add one click night mode; check whether the code
structure for night mode already exists first; make a step-by-step process so a
new session/agent can continue the job."

---

## Step 0 — What already existed (check this first, always)

Theming infrastructure was already fully built; only a visible toggle button
was missing. Verified inventory (repo `pixelmart-client`):

| Piece | Location |
|---|---|
| `next-themes` dependency | `package.json` (`"next-themes": "^0.4.6"`) |
| Theme provider wiring | `components/providers.tsx:39` wraps the app in `ThemeProvider` under the root layout (`app/layout.tsx:70`) |
| Provider config | `components/theme-provider.tsx:11-17` — `attribute="class"`, `defaultTheme="system"`, `enableSystem`, `disableTransitionOnChange` |
| Hidden keyboard hotkey | `components/theme-provider.tsx:37-69` — pressing `d` (outside inputs) toggles light/dark. Undiscoverable, hence the button. |
| Dark design tokens | `app/globals.css:107+` (`.dark { … }` full token set: background/card/sidebar/…) and class-based variant `@custom-variant dark (&:is(.dark *))` at `app/globals.css:5` |
| `dark:` variants in UI primitives | `components/ui/{button,input,textarea,select,badge,dropdown-menu}.tsx` (shadcn defaults) |
| Themed toasts | `components/providers.tsx:11-21` (`ThemedToaster`) |
| Hydration guard | `app/layout.tsx:66` (`suppressHydrationWarning` on `<html>`) — required so next-themes' pre-hydration class script does not warn |

**Missing piece found:** no visible toggle anywhere (no `Moon`/`Sun` icon,
no `ModeToggle`/`ThemeToggle` component). Fix = one small component + two
placement edits. No CSS, dependency, or config changes needed.

Rule for future agents: before adding any theme feature, re-read the table
above and `git log --oneline -5` — do not reinstall/rebuild infrastructure
that already exists.

## Step 1 — Add the toggle component

File: `components/theme-toggle.tsx` (created, commit `2fa03eb`). Key points:

- `"use client"`, `useTheme()` from `next-themes`, shadcn `Button`
  (`variant="ghost"`, `size="icon"`, `className="relative"`).
- Click: `setTheme(resolvedTheme === "dark" ? "light" : "dark")`.
  `resolvedTheme` is system-aware, so the first click from the default
  `system` theme goes to the opposite of what the user currently sees.
  next-themes persists the choice itself (localStorage key `theme`,
  values `light`/`dark`/`system`) — no manual storage code.
- Icons are CSS-driven, **no mounted-state gate**: `Sun` uses
  `rotate-0 scale-100 dark:-rotate-90 dark:scale-0`, `Moon` the inverse,
  both `transition-all`. Because the `dark` class is applied to `<html>`
  by next-themes' inline script before hydration, the correct icon shows
  on first paint with no flicker and no hydration mismatch.
- `aria-label="Toggle night mode"` + `title` + visually-hidden text for a11y.
  (Tests/automation select it by this label.)

## Step 2 — Place the toggle (two headers)

1. Public header — `components/layout/public-header.tsx`:
   - desktop cluster (`hidden md:flex`, right side): `<ThemeToggle />`
     before the cart link;
   - mobile: wrapped with the hamburger button in
     `<div className="flex items-center gap-1 md:hidden">` so the toggle
     is always reachable in the top bar.
2. Dashboard topbar — `components/layout/dashboard-shell.tsx`: import +
   `<ThemeToggle />` in the header flex row, immediately before the
   user/sign-in block. This covers buyer, seller, and admin dashboards
   (one shared shell via `app/dashboard/layout.tsx`).

To add the toggle anywhere else later: `import { ThemeToggle } from
"@/components/theme-toggle"` and render it — nothing else needed.

## Step 3 — Verify (required before calling it done)

Automated checks:

```powershell
# in pixelmart-client
npm run typecheck   # expect exit 0
npm run lint        # expect exit 0
```

Browser check (Playwright; `@playwright/test` is a devDependency). Recreate
a temp script outside the repo if needed — pattern used this session
(then deleted):

1. Start both dev servers: `npm run dev` in `pixelmart-server` and
   `pixelmart-client` (ports 5000/3000). Note: the server can rarely fail
   its first MongoDB connect (`database connection failed`) — just restart it.
2. Open `/`, assert `button[aria-label="Toggle night mode"]` visible.
3. Click it → `document.documentElement.classList` contains `dark` and
   `localStorage.theme === "dark"`. Reload → still dark (persistence).
4. Sign in as admin → `/dashboard/admin` → topbar toggle present; click
   flips class both ways; `localStorage.theme` follows (`dark`/`light`).
5. Screenshot home + dashboard in dark mode and eyeball contrast
   (2026-12-25 result: home dark renders cleanly; dashboard dark tokens
   are the same `.dark` set, admin navy sidebar is intentionally
   role-branded and unchanged).

Production check after deploy: same script with the prod base URL
(`https://pixelmart-client-pro.vercel.app`) — all assertions above passed
on 2026-12-25.

## Step 4 — Commit & deploy

```powershell
# client repo (pixelmart-client) — confirm you are in the linked folder;
# team must be ruku1. NEVER deploy from the Vercel dashboard (Git links
# point at template repos — see AGENTS.md safeguards).
vercel whoami
vercel deploy --prod        # remote build; --prebuilt is forbidden on Windows

git add components/theme-toggle.tsx components/layout/public-header.tsx components/layout/dashboard-shell.tsx
git commit -m "feat(client): add one-click night mode toggle"
```

History for this feature: code commit `2fa03eb`, followed by a docs commit
(this file + `PROJECT_STATUS.md` entries in both repos, message
`docs(client): record night mode toggle` / server companion
`docs(server): record night mode toggle`), then `git push origin main` in
both repos. **Pushing does not deploy** (template-repo Git links, AGENTS.md
D6) — the CLI deploy above is what put it live.

One transient `Error: fetch failed` was seen on the first prod deploy
attempt 2026-12-25; re-running the same command succeeded. Retry once
before investigating.

## Step 5 — Optional follow-ups (not done, only if the owner asks)

- Three-way control (Light / Dark / System) instead of the binary toggle:
  reuse `setTheme("system")` (already supported by the provider config);
  the `d` hotkey in `theme-provider.tsx` only flips light↔dark explicitly.
- Per-page audit of hardcoded light colors (`bg-white`, hex values) that
  bypass tokens — grep for `bg-white`/`#FFF` in `components/`+`app/` if any
  surface looks wrong in dark mode; replace with token classes
  (`bg-card`, `bg-background`, …), do not add `dark:` overrides ad hoc.
- Remembering the choice is already handled (localStorage `theme`); there
  is no per-user server-side preference.

## Resume checklist (if a session ended mid-job)

Run in both repos, in order, and continue from the first matching state:

1. `git status -sb` and `git log --oneline -5`
   - Clean tree + `2fa03eb` present → feature is committed; check Step 4
     deployment state below, then stop (nothing to redo).
   - `components/theme-toggle.tsx` untracked/modified → implementation was
     in progress: finish Steps 1–2 by comparing against the description
     above, then continue at Step 3.
2. `git log origin/main..HEAD` non-empty → commits exist but were not
   pushed: finish verification (Step 3), then `git push origin main`.
3. Pushed but prod not verified → run Step 3 against production; if the
   toggle is missing there, run the Step 4 deploy (CLI from
   `pixelmart-client`, team `ruku1`) and re-verify.
4. Always finish by updating `PROJECT_STATUS.md` (both repos keep
   companion entries) and handing off with hashes + `Git committed: YES/NO`
   stated explicitly.
