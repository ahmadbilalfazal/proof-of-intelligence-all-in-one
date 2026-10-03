"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Activity, Building2, LayoutDashboard, LogOut, MessageSquare, Shield, Signal, Target, Trophy, Users } from "lucide-react";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { useAuth } from "./auth-provider";
import { cn } from "@/lib/cn";

const nav = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/rooms", label: "Practice", icon: Signal },
  { href: "/challenges", label: "Explore", icon: Target },
  { href: "/rankings", label: "People", icon: Trophy },
  { href: "/feed", label: "Home", icon: Users },
  { href: "/messages", label: "Messages", icon: MessageSquare },
  { href: "/company", label: "Talent search", icon: Building2 },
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
      <div className="grid min-h-screen place-items-center bg-[var(--canvas)] text-[var(--muted)]">
        <div className="flex items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-5 py-3 shadow-[var(--shadow)]">
          <Activity className="animate-pulse text-[var(--accent)]" />
          Loading your workspace…
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[270px_1fr]">
      <aside className="relative hidden border-r border-[var(--line)] bg-[var(--canvas)] p-5 lg:sticky lg:top-0 lg:block lg:h-screen">
        <div className="flex items-center justify-between">
          <Logo />
          <ThemeToggle compact />
        </div>

        <div className="mt-7 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3">
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--muted)]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--signal)]" />
            Your network
          </div>
        </div>

        <nav className="mt-6 space-y-1.5">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "group grid grid-cols-[1fr_18px] items-center gap-2 rounded-xl px-3 py-2.5 text-sm transition",
                pathname.startsWith(item.href) ? "bg-[var(--surface)] text-[var(--ink)] ring-1 ring-[var(--line)]" : "text-[var(--muted)] hover:bg-[var(--surface)]"
              )}
            >
              <span className="font-medium">{item.label}</span>
              <item.icon size={15} className="opacity-70" />
            </Link>
          ))}

          {user.role === "ADMIN" && (
            <Link
              href="/admin"
              className={cn(
                "group grid grid-cols-[1fr_18px] items-center gap-2 rounded-xl px-3 py-2.5 text-sm transition",
                pathname.startsWith("/admin") ? "bg-[var(--surface)] text-[var(--ink)] ring-1 ring-[var(--line)]" : "text-[var(--muted)] hover:bg-[var(--surface)]"
              )}
            >
              <span className="font-medium">Control room</span>
              <Shield size={15} />
            </Link>
          )}
        </nav>

        <div className="absolute bottom-5 left-5 right-5">
          <Link href={`/profile/${user.id}`} className="mb-3 grid grid-cols-[42px_1fr_auto] items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3 shadow-sm">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--ink)] text-xs font-semibold text-[var(--canvas)]">
              {user.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">{user.name}</div>
              <div className="truncate text-[10px] uppercase tracking-[0.14em] text-[var(--muted)]">{user.role.toLowerCase()}</div>
            </div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">ID</span>
          </Link>

          <button
            onClick={async () => {
              await logout();
              router.push("/");
            }}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-[var(--muted)] transition hover:bg-[var(--surface)]"
          >
            <LogOut size={15} />
            Sign out
          </button>
        </div>
      </aside>

      <main className="pb-24 lg:pb-0">
        <header className="flex h-20 items-center justify-between border-b border-[var(--line)] bg-[var(--canvas)] px-4 lg:hidden">
          <Logo />
          <div className="flex items-center gap-2">
            <ThemeToggle compact />
            <Link href={`/profile/${user.id}`} className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--ink)] text-xs font-semibold text-[var(--canvas)]">
              {user.name.slice(0, 2).toUpperCase()}
            </Link>
          </div>
        </header>

        <div className="mx-auto max-w-[1540px] p-4 sm:p-7 lg:p-10">{children}</div>
      </main>

      <nav className="fixed inset-x-3 bottom-3 z-50 flex items-center justify-around rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-2 shadow-[var(--shadow)] lg:hidden">
        {nav.slice(0, 5).map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-label={item.label}
            className="grid h-11 w-11 place-items-center rounded-xl"
            style={pathname.startsWith(item.href) ? { background: "var(--accent)", color: "white" } : { color: "var(--muted)" }}
          >
            <item.icon size={18} />
          </Link>
        ))}
      </nav>
    </div>
  );
}

