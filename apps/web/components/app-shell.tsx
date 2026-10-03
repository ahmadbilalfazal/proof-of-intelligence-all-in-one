"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import {
  BarChart3,
  BriefcaseBusiness,
  Compass,
  Home,
  LogOut,
  MessageSquare,
  Shield,
  Users,
  Video,
} from "lucide-react";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { useAuth } from "./auth-provider";
import { cn } from "@/lib/cn";

const primaryNav = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/rooms", label: "Rooms", icon: Video },
  { href: "/challenges", label: "Challenges", icon: Compass },
  { href: "/rankings", label: "People", icon: BarChart3 },
  { href: "/feed", label: "Network", icon: Users },
  { href: "/messages", label: "Messages", icon: MessageSquare },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="app-loading">
        <Logo />
        <span>Loading your workspace…</span>
      </div>
    );
  }

  const companyAccess = ["RECRUITER", "COMPANY_ADMIN", "ADMIN"].includes(user.role);
  const nav = companyAccess
    ? [...primaryNav, { href: "/company", label: "Talent", icon: BriefcaseBusiness }]
    : primaryNav;

  const active = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="app-frame">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="topbar-brand"><Logo /></div>

          <nav className="desktop-nav" aria-label="Primary navigation">
            {nav.map((item) => (
              <Link key={item.href} href={item.href} className={cn("nav-item", active(item.href) && "nav-item-active")}>
                <item.icon size={18} strokeWidth={1.9} />
                <span>{item.label}</span>
              </Link>
            ))}
            {user.role === "ADMIN" && (
              <Link href="/admin" className={cn("nav-item", active("/admin") && "nav-item-active")}>
                <Shield size={18} strokeWidth={1.9} />
                <span>Admin</span>
              </Link>
            )}
          </nav>

          <div className="topbar-actions">
            <ThemeToggle compact />
            <Link href={`/profile/${user.id}`} className="account-button" aria-label="Open your profile">
              <span className="account-avatar">{user.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span>
              <span className="account-name">{user.name.split(" ")[0]}</span>
            </Link>
            <button
              type="button"
              className="icon-button signout-button"
              aria-label="Sign out"
              onClick={async () => {
                await logout();
                router.push("/");
              }}
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </header>

      <main className="app-main">
        <div className="app-content">{children}</div>
      </main>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {nav.slice(0, 5).map((item) => (
          <Link key={item.href} href={item.href} className={cn("mobile-nav-item", active(item.href) && "mobile-nav-item-active")}>
            <item.icon size={20} strokeWidth={1.9} />
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
