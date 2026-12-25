"use client";

import {
  ClipboardCheck,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Package,
  PanelLeft,
  PlusCircle,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Star,
  Store,
  Tags,
  TrendingUp,
  UserRound,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import type { ShellUser } from "@/components/layout/types";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import Image from "next/image";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

interface NavGroup {
  heading: string;
  items: NavItem[];
}

/**
 * Shell navigation for every planned workspace page (C18–C29).
 * When a user is supplied (C8 session wiring) only their role's group
 * (plus Overview) is shown; without one all groups render as a preview.
 */
const ROLE_GROUP_HEADING: Record<NonNullable<ShellUser["role"]>, string> = {
  buyer: "Buyer workspace",
  seller: "Seller workspace",
  admin: "Admin console",
};
const NAV_GROUPS: NavGroup[] = [
  {
    heading: "Overview",
    items: [{ label: "Dashboard", href: "/dashboard", icon: LayoutDashboard }],
  },
  {
    heading: "Buyer workspace",
    items: [
      { label: "Overview", href: "/dashboard/buyer", icon: LayoutDashboard },
      { label: "My Purchases", href: "/dashboard/buyer/purchases", icon: ShoppingBag },
      { label: "My Reviews", href: "/dashboard/buyer/reviews", icon: Star },
      { label: "Profile", href: "/dashboard/buyer/profile", icon: UserRound },
    ],
  },
  {
    heading: "Seller workspace",
    items: [
      { label: "Overview", href: "/dashboard/seller", icon: Store },
      { label: "My Products", href: "/dashboard/seller/products", icon: Package },
      { label: "Add Product", href: "/dashboard/seller/products/add", icon: PlusCircle },
      { label: "Sales", href: "/dashboard/seller/sales", icon: TrendingUp },
      { label: "Earnings", href: "/dashboard/seller/earnings", icon: Wallet },
      { label: "Reviews", href: "/dashboard/seller/reviews", icon: Star },
      { label: "Profile", href: "/dashboard/seller/profile", icon: UserRound },
    ],
  },
  {
    heading: "Admin console",
    items: [
      { label: "Overview", href: "/dashboard/admin", icon: ShieldCheck },
      { label: "Users", href: "/dashboard/admin/users", icon: Users },
      { label: "Seller Applications", href: "/dashboard/admin/seller-applications", icon: ClipboardCheck },
      { label: "Products", href: "/dashboard/admin/products", icon: Package },
      { label: "Categories", href: "/dashboard/admin/categories", icon: Tags },
      { label: "Orders", href: "/dashboard/admin/orders", icon: ShoppingCart },
      { label: "Payments", href: "/dashboard/admin/payments", icon: CreditCard },
      { label: "Reviews", href: "/dashboard/admin/reviews", icon: Star },
      { label: "Profile", href: "/dashboard/admin/profile", icon: UserRound },
    ],
  },
];

const ALL_ITEMS: NavItem[] = NAV_GROUPS.flatMap((group) => group.items);

function titleForPath(pathname: string): string {
  const match = [...ALL_ITEMS]
    .sort((a, b) => b.href.length - a.href.length)
    .find(
      (item) =>
        pathname === item.href || pathname.startsWith(`${item.href}/`),
    );
  return match ? match.label : "Dashboard";
}

function initialsFor(user: ShellUser): string {
  const source = user.name ?? user.email ?? "P";
  return source
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

/** Profile photo when set (ImgBB/Google hosts are allowlisted), else initials. */
function ShellAvatar({ user }: { user: ShellUser }) {
  if (user.image) {
    return (
      <Image
        src={user.image}
        alt={user.name ?? user.email ?? "Profile"}
        width={36}
        height={36}
        className="size-9 shrink-0 rounded-full object-cover"
      />
    );
  }
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
      {initialsFor(user) || "P"}
    </span>
  );
}

interface DashboardShellProps {
  children: ReactNode;
  user?: ShellUser | null;
  onLogout?: () => void;
}

export function DashboardShell({ children, user, onLogout }: DashboardShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const title = titleForPath(pathname);
  const visibleGroups = user
    ? NAV_GROUPS.filter(
        (group) =>
          group.heading === "Overview" ||
          group.heading === ROLE_GROUP_HEADING[user.role],
      )
    : NAV_GROUPS;

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  // Admin console gets the locked navy sidebar treatment (plan §3); other
  // roles keep the standard token sidebar.
  const isAdmin = user?.role === "admin";

  const sidebarContent = (
    <>
      <div
        className={cn(
          "flex h-16 items-center justify-between border-b px-4",
          isAdmin && "border-white/10",
        )}
      >
        <Logo />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="lg:hidden"
          aria-label="Close dashboard menu"
          onClick={() => setMobileOpen(false)}
        >
          <X aria-hidden />
        </Button>
      </div>

      <nav aria-label="Dashboard" className="flex-1 space-y-6 overflow-y-auto p-3">
        {visibleGroups.map((group) => (
          <div key={group.heading}>
            <h2
              className={cn(
                "px-3 pb-2 text-xs font-semibold tracking-wide uppercase",
                isAdmin ? "text-white/50" : "text-muted-foreground",
              )}
            >
              {group.heading}
            </h2>
            <ul className="space-y-1">
              {group.items.map((item) => (
                <li key={`${group.heading}-${item.label}`}>
                  <Link
                    href={item.href}
                    aria-current={isActive(item.href) ? "page" : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground",
                      isActive(item.href) &&
                        "bg-sidebar-accent text-sidebar-accent-foreground",
                      isAdmin && "text-white/70 hover:bg-white/10 hover:text-white",
                      isAdmin &&
                        isActive(item.href) &&
                        "bg-white/15 text-white",
                    )}
                  >
                    <item.icon className="size-4 shrink-0" aria-hidden />
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className={cn("border-t p-3", isAdmin && "border-white/10")}>
        {user ? (
          <div className="flex items-center gap-3 px-2 py-1">
            <ShellAvatar user={user} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">
                {user.name ?? user.email ?? "Account"}
              </span>
              <span
                className={cn(
                  "block text-xs capitalize",
                  isAdmin ? "text-white/60" : "text-muted-foreground",
                )}
              >
                {user.role}
              </span>
            </span>
            {onLogout ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Logout"
                onClick={onLogout}
              >
                <LogOut aria-hidden />
              </Button>
            ) : null}
          </div>
        ) : (
          <Link
            href="/login"
            className={cn(buttonVariants({ variant: "outline" }), "w-full")}
            onClick={() => setMobileOpen(false)}
          >
            Sign in
          </Link>
        )}
      </div>
    </>
  );

  return (
    <div className="min-h-svh bg-background">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden w-[264px] flex-col border-r bg-sidebar text-sidebar-foreground lg:flex",
          isAdmin && "bg-navy text-white",
        )}
      >
        {sidebarContent}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close dashboard menu"
            className="absolute inset-0 bg-navy/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside
            className={cn(
              "absolute inset-y-0 left-0 flex w-[264px] flex-col bg-sidebar text-sidebar-foreground shadow-xl",
              isAdmin && "bg-navy text-white",
            )}
          >
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      <div className="flex min-h-svh flex-col lg:pl-[264px]">
        <header className="sticky top-0 z-30 border-b bg-card">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label="Open dashboard menu"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
            >
              <PanelLeft aria-hidden />
            </Button>
            <div className="min-w-0 flex-1">
              {/* The page content owns the h1; the topbar label is neutral
                  text so each route has exactly one main heading (a11y). */}
              <p className="truncate text-base font-semibold">{title}</p>
              <p className="truncate text-xs text-muted-foreground">
                PixelMart Dashboard
              </p>
            </div>
            <ThemeToggle />
            {user ? (
              <div className="flex items-center gap-2">
                <span className="hidden text-sm font-medium sm:inline">
                  {user.name ?? user.email}
                </span>
                <ShellAvatar user={user} />
                {onLogout ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Logout"
                    onClick={onLogout}
                  >
                    <LogOut aria-hidden />
                  </Button>
                ) : null}
              </div>
            ) : (
              <Link
                href="/login"
                className={buttonVariants({ variant: "default" })}
              >
                Sign in
              </Link>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1320px] flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
