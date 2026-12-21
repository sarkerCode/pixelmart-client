"use client";

import { LogOut, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import { Logo } from "@/components/layout/logo";
import {
  roleDashboardHref,
  type ShellUser,
  type ShellUserRole,
} from "@/components/layout/types";
import { Button, buttonVariants } from "@/components/ui/button";
import { signOut, useSession } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "Explore", href: "/explore" },
  { label: "Become a Seller", href: "/become-seller" },
] as const;

const KNOWN_ROLES: ShellUserRole[] = ["buyer", "seller", "admin"];

/** Session-driven user summary for the nav (access control lives in C8 guards). */
function shellUserFromSession(sessionUser: {
  name?: string | null;
  email?: string | null;
  role?: unknown;
} | null | undefined): ShellUser | null {
  if (!sessionUser) return null;
  const role = KNOWN_ROLES.find((known) => known === sessionUser.role) ?? "buyer";
  return {
    name: sessionUser.name ?? undefined,
    email: sessionUser.email ?? undefined,
    role,
  };
}

export function PublicHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { data: session, isPending } = useSession();
  const user = shellUserFromSession(
    session?.user as { name?: string; email?: string; role?: unknown } | undefined,
  );
  const onLogout = async () => {
    await signOut().catch(() => undefined);
    setMobileOpen(false);
    router.replace("/");
    router.refresh();
  };

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const authLinks = isPending ? (
    <span
      aria-hidden
      className="h-8 w-32 animate-pulse rounded-lg bg-muted"
    />
  ) : (
    <>
      {user ? (
        <>
          <span className="hidden max-w-40 truncate text-sm text-muted-foreground lg:inline">
            {user.name ?? user.email}
          </span>
          <Link
            href={roleDashboardHref[user.role]}
            className={buttonVariants({ variant: "default" })}
            onClick={() => setMobileOpen(false)}
          >
            Dashboard
          </Link>
          {onLogout ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => void onLogout()}
            >
              <LogOut aria-hidden />
              Logout
            </Button>
          ) : null}
        </>
      ) : (
        <>
          <Link
            href="/login"
            className={buttonVariants({ variant: "ghost" })}
            onClick={() => setMobileOpen(false)}
          >
            Login
          </Link>
          <Link
            href="/register"
            className={buttonVariants({ variant: "default" })}
            onClick={() => setMobileOpen(false)}
          >
            Register
          </Link>
        </>
      )}
    </>
  );

  return (
    <header className="sticky top-0 z-40 border-b bg-card">
      <div className="mx-auto flex h-16 w-full max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Logo />

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive(link.href) ? "page" : undefined}
              className={cn(
                "rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                isActive(link.href) && "bg-muted text-foreground",
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">{authLinks}</div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="md:hidden"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((open) => !open)}
        >
          {mobileOpen ? <X aria-hidden /> : <Menu aria-hidden />}
        </Button>
      </div>

      {mobileOpen ? (
        <div className="border-t md:hidden">
          <nav
            aria-label="Mobile"
            className="mx-auto flex w-full max-w-[1320px] flex-col gap-1 px-4 py-3 sm:px-6"
          >
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive(link.href) ? "page" : undefined}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
                  isActive(link.href) && "bg-muted text-foreground",
                )}
              >
                {link.label}
              </Link>
            ))}
            <div className="mt-2 flex items-center gap-2 border-t pt-3">
              {authLinks}
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
