# PixelMart Client

The customer-facing web app of **PixelMart**, a digital-product marketplace
where creators sell UI kits, icon packs, templates, fonts, graphics and
mockups, and buyers purchase and download them securely.

Built with Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 and
shadcn/ui-style components on Base UI; authentication is Better Auth with a
MongoDB adapter and a JWT plugin, and data comes from the companion Express
API in `pixelmart-server`.

- **Live site:** _pending deployment_ (`https://<pixelmart-client>.vercel.app`)
- **API:** _pending deployment_ (`https://<pixelmart-server>.vercel.app`)
- **Server repo:** `pixelmart-server` (Express 5 + TypeScript + MongoDB Atlas)

## Features

- Browse a marketplace home (hero search, featured/trending/recent products,
  top creators, latest reviews, AI recommendations), Explore with
  search + category/price/rating/file-type filters, sort and pagination
  (all URL-synced), product details, and public seller storefronts.
- Guest-allowed cart and a protected checkout that creates server-validated
  orders and pays through hosted Stripe Checkout; success/cancel pages show
  only server-verified payment state.
- Better Auth email/password + Google sign-in with JWT-backed API calls,
  reload-safe role guards (buyer/seller/admin), blocked-account handling.
- Buyer dashboard (overview, purchases with secure downloads, reviews,
  profile with photo upload).
- Seller dashboard (overview with charts, add/edit products with direct
  private-Blob file upload, sales, earnings, reviews, profile).
- Admin console with a navy sidebar (overview, users, seller applications,
  product moderation, orders, payments, review moderation).
- Light/dark theme with the locked brand token set, responsive layouts,
  loading/error/empty states throughout.

## Tech stack

Runtime: `next` 16.5.1 · `react`/`react-dom` 19.3.1 · `better-auth` (JWT
plugin, MongoDB adapter) · `mongodb` · `@tanstack/react-query` ·
`@vercel/blob` (client uploads) · `zod` · `recharts` · `framer-motion` ·
`sonner` · `next-themes` · `lucide-react` · `@base-ui/react` + `shadcn`
primitives · `class-variance-authority` · Tailwind CSS 4 (+
`tw-animate-css`).

Dev: `typescript` · `eslint` + `eslint-config-next` · `prettier` (+
Tailwind plugin) · `@tailwindcss/postcss`.

## Getting started

```bash
npm install
cp .env.example .env.local   # then fill values locally (never commit them)
npm run dev                 # http://localhost:3000
```

Scripts: `dev`, `build`, `start`, `lint`, `typecheck`, `format`.

## Environment variables

Names only (see `ENV_SETUP.md`); values are set locally and on Vercel:

| Variable | Where | Purpose |
|---|---|---|
| `MONGODB_URI` | server-only | Atlas database shared with the API |
| `BETTER_AUTH_SECRET` / `BETTER_AUTH_URL` | server-only | Better Auth signing / base URL |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | server-only | Google sign-in |
| `NEXT_PUBLIC_API_URL` | public | Express API origin, no trailing slash |
| `NEXT_PUBLIC_APP_URL` | public | This app's origin |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | public | Reserved for Stripe.js (hosted Checkout needs none) |

## Deploying to Vercel (checklist)

Project root `pixelmart-client`, preset Next.js. Set the variables above for
Production (`NEXT_PUBLIC_API_URL` = server domain, no trailing slash;
`BETTER_AUTH_URL`/`NEXT_PUBLIC_APP_URL` = this domain). Add the production
Google OAuth callback `https://<client-domain>/api/auth/callback/google`.
Before going live: no `.env*` secret file is tracked, builds pass locally,
and every route (public + private per role) survives a refresh.
