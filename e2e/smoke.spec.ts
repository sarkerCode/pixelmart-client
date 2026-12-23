import { expect, test } from "@playwright/test";

/**
 * Guest smoke coverage (B5): every public route serves 200 with the
 * PixelMart title shell, the login form renders, protected segments
 * redirect guests to /login preserving returnTo (reload-safe guards,
 * C8/B3), and unknown routes render the 404 page. Signed-in flows are
 * intentionally out of scope (no seeded test accounts in automation).
 */

const PUBLIC_ROUTES = [
  "/",
  "/explore",
  "/login",
  "/register",
  "/become-seller",
  "/cart",
  "/about",
  "/contact",
  "/privacy",
  "/terms",
  "/unauthorized",
];

test.describe("public routes load", () => {
  for (const route of PUBLIC_ROUTES) {
    test(`GET ${route} -> 200`, async ({ page }) => {
      const response = await page.goto(route);
      expect(response?.ok()).toBe(true);
      await expect(page).toHaveTitle(/PixelMart/);
    });
  }
});

test("login form renders", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByText("Welcome back")).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
});

test("unknown route renders the 404 page", async ({ page }) => {
  const response = await page.goto("/this-route-does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();
});

const GUEST_REDIRECTS: Array<{ route: string; returnTo: string }> = [
  { route: "/dashboard", returnTo: "%2Fdashboard" },
  { route: "/dashboard/buyer", returnTo: "%2Fdashboard%2Fbuyer" },
  { route: "/dashboard/seller", returnTo: "%2Fdashboard%2Fseller" },
  { route: "/dashboard/admin", returnTo: "%2Fdashboard%2Fadmin" },
  {
    route: "/dashboard/admin/categories",
    returnTo: "%2Fdashboard%2Fadmin%2Fcategories",
  },
  { route: "/checkout", returnTo: "%2Fcheckout" },
];

test.describe("guest guard redirects preserve returnTo", () => {
  for (const { route, returnTo } of GUEST_REDIRECTS) {
    test(`guest ${route} -> login`, async ({ page }) => {
      await page.goto(route);
      await expect(page).toHaveURL(
        new RegExp(`/login\\?returnTo=${returnTo}$`),
      );
    });
  }
});
