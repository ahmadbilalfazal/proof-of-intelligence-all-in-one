"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  BriefcaseBusiness,
  Building2,
  ChevronDown,
  Compass,
  Home,
  LogOut,
  MessageSquare,
  Plus,
  Search,
  Shield,
  Users,
  Video,
} from "lucide-react";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { Avatar } from "./ui";
import { useAuth } from "./auth-provider";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";

const memberNav = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/feed", label: "Network", icon: Users },
  { href: "/jobs", label: "Jobs", icon: BriefcaseBusiness },
  { href: "/challenges", label: "Challenges", icon: Compass },
  { href: "/messages", label: "Messages", icon: MessageSquare },
];

type Notification = {
  id: string;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const { data: notifications = [] } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => api.get<Notification[]>("/api/users/me/notifications"),
    enabled: Boolean(user),
    refetchInterval: 30_000,
  });

  const { data: companyWorkspaces = [] } = useQuery({
    queryKey: ["company-workspace", "nav"],
    queryFn: () => api.get<any[]>("/api/company/workspace"),
    enabled: Boolean(user),
  });

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
    else if (!loading && user && !user.onboarded) router.replace("/onboarding");
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="app-loading">
        <Logo />
        <span>Opening Proof…</span>
      </div>
    );
  }

  const companyAccess =
    user.role === "ADMIN" || companyWorkspaces.some((company: any) => company.canHire);
  const canCreateSessions =
    ["MODERATOR", "ADMIN"].includes(user.role) ||
    companyWorkspaces.some((company: any) => company.canHire);
  const nav = [
    ...memberNav,
    ...(canCreateSessions ? [{ href: "/rooms", label: "Sessions", icon: Video }] : []),
    ...(companyAccess ? [{ href: "/company", label: "Talent", icon: Building2 }] : []),
  ];
  const unread = notifications.filter((item) => !item.readAt).length;
  const active = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    const value = search.trim();
    router.push(value ? `/rankings?q=${encodeURIComponent(value)}` : "/rankings");
  }

  async function markNotificationsRead() {
    await api.post("/api/users/me/notifications/read").catch(() => undefined);
    await queryClient.invalidateQueries({ queryKey: ["notifications"] });
  }

  return (
    <div className="app-frame">
      <header className="app-topbar">
        <div className="app-topbar-inner">
          <div className="app-brand-zone">
            <Logo href="/dashboard" />
            <form className="global-search" onSubmit={submitSearch}>
              <Search size={16} aria-hidden="true" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search people, skills, or schools"
                aria-label="Search people"
              />
            </form>
          </div>

          <nav className="app-primary-nav" aria-label="Primary navigation">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn("app-nav-link", active(item.href) && "app-nav-link-active")}
              >
                <item.icon size={18} strokeWidth={1.8} />
                <span>{item.label}</span>
              </Link>
            ))}
            {user.role === "ADMIN" && (
              <Link
                href="/admin"
                className={cn("app-nav-link", active("/admin") && "app-nav-link-active")}
              >
                <Shield size={18} strokeWidth={1.8} />
                <span>Admin</span>
              </Link>
            )}
          </nav>

          <div className="app-user-zone">
            {canCreateSessions && (
              <Link href="/rooms" className="new-room-button">
                <Plus size={16} />
                <span>New session</span>
              </Link>
            )}

            <div className="header-menu-wrap">
              <button
                type="button"
                className="header-icon-button"
                aria-label="Notifications"
                onClick={() => {
                  setNotificationsOpen((value) => !value);
                  setAccountOpen(false);
                }}
              >
                <Bell size={19} />
                {unread > 0 && <span className="notification-count">{Math.min(unread, 9)}</span>}
              </button>
              {notificationsOpen && (
                <div className="header-popover notification-popover">
                  <div className="popover-heading">
                    <strong>Notifications</strong>
                    {unread > 0 && (
                      <button type="button" onClick={() => void markNotificationsRead()}>
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="notification-list">
                    {notifications.slice(0, 7).map((item) => (
                      <Link
                        key={item.id}
                        href={item.link || "/dashboard"}
                        className={cn("notification-item", !item.readAt && "notification-item-unread")}
                        onClick={() => setNotificationsOpen(false)}
                      >
                        <span className="notification-dot" />
                        <span>
                          <strong>{item.title}</strong>
                          <small>{item.body}</small>
                          <time>{new Date(item.createdAt).toLocaleDateString()}</time>
                        </span>
                      </Link>
                    ))}
                    {!notifications.length && (
                      <div className="popover-empty">You’re all caught up.</div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="header-menu-wrap">
              <button
                type="button"
                className="account-trigger"
                onClick={() => {
                  setAccountOpen((value) => !value);
                  setNotificationsOpen(false);
                }}
              >
                <Avatar name={user.name} src={user.avatarUrl} size="sm" />
                <ChevronDown size={14} />
              </button>
              {accountOpen && (
                <div className="header-popover account-popover">
                  <Link
                    href={`/profile/${user.id}`}
                    className="account-summary"
                    onClick={() => setAccountOpen(false)}
                  >
                    <Avatar name={user.name} src={user.avatarUrl} size="md" />
                    <span>
                      <strong>{user.name}</strong>
                      <small>{user.email}</small>
                    </span>
                  </Link>
                  <div className="popover-divider" />
                  <Link href={`/profile/${user.id}`} className="popover-row" onClick={() => setAccountOpen(false)}>
                    View profile
                  </Link>
                  <Link href="/companies" className="popover-row" onClick={() => setAccountOpen(false)}>
                    Companies
                  </Link>
                  <div className="popover-row-static">
                    <ThemeToggle />
                  </div>
                  <div className="popover-divider" />
                  <button
                    type="button"
                    className="popover-row popover-button"
                    onClick={async () => {
                      await logout();
                      router.push("/");
                    }}
                  >
                    <LogOut size={16} />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="app-main">
        <div className="app-content">{children}</div>
      </main>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {memberNav.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn("mobile-nav-item", active(item.href) && "mobile-nav-item-active")}
          >
            <item.icon size={20} strokeWidth={1.8} />
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
