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
  { href: "/rooms", label: "Logic rooms", icon: Signal },
  { href: "/challenges", label: "Challenges", icon: Target },
  { href: "/rankings", label: "Index", icon: Trophy },
  { href: "/feed", label: "Network", icon: Users },
  { href: "/messages", label: "Messages", icon: MessageSquare },
  { href: "/company", label: "Talent search", icon: Building2 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => { if (!loading && !user) router.replace("/login"); }, [loading, user, router]);
  if (loading || !user) return <div className="grid min-h-screen place-items-center"><div className="flex items-center gap-3 text-sm text-zinc-500"><Activity className="animate-pulse"/>Reading your evidence ledger…</div></div>;
  return <div className="min-h-screen lg:grid lg:grid-cols-[286px_1fr]">
    <aside className="relative hidden border-r p-6 lg:sticky lg:top-0 lg:block lg:h-screen" style={{borderColor:"var(--line)",background:"color-mix(in srgb,var(--canvas) 88%,transparent)"}}>
      <div className="flex items-center justify-between"><Logo/><ThemeToggle compact/></div>
      <div className="mt-9 flex items-center gap-3 border-y py-3 text-[10px] font-bold uppercase tracking-[.16em]" style={{borderColor:"var(--line)",color:"var(--muted)"}}><span className="h-2 w-2 animate-pulse rounded-full" style={{background:"var(--signal)"}}/>Evidence network online</div>
      <nav className="mt-6 space-y-1">
        {nav.map((item,index) => <Link key={item.href} href={item.href} className={cn("group grid grid-cols-[26px_1fr_18px] items-center gap-2 border-l-2 px-3 py-3 text-sm transition", pathname.startsWith(item.href)?"":"border-transparent")} style={pathname.startsWith(item.href)?{borderColor:"var(--accent)",background:"var(--surface)",color:"var(--ink)"}:{color:"var(--muted)"}}><span className="font-mono text-[9px] opacity-60">{String(index+1).padStart(2,"0")}</span><span className="font-semibold">{item.label}</span><item.icon size={15} className="opacity-70"/></Link>)}
        {user.role === "ADMIN" && <Link href="/admin" className={cn("group grid grid-cols-[26px_1fr_18px] items-center gap-2 border-l-2 px-3 py-3 text-sm transition", pathname.startsWith("/admin")?"":"border-transparent")} style={pathname.startsWith("/admin")?{borderColor:"var(--signal)",background:"var(--surface)",color:"var(--ink)"}:{color:"var(--muted)"}}><span className="font-mono text-[9px] opacity-60">08</span><span className="font-semibold">Control room</span><Shield size={15}/></Link>}
      </nav>
      <div className="absolute bottom-5 left-5 right-5">
        <Link href={`/profile/${user.id}`} className="mb-2 grid grid-cols-[42px_1fr_auto] items-center gap-3 border p-3" style={{borderColor:"var(--line)",background:"var(--surface)"}}><div className="grid h-10 w-10 place-items-center font-bold" style={{background:"var(--ink)",color:"var(--canvas)",boxShadow:"3px 3px 0 var(--signal)"}}>{user.name.slice(0, 2).toUpperCase()}</div><div className="min-w-0"><div className="truncate text-sm font-bold">{user.name}</div><div className="truncate text-[10px] uppercase tracking-[.12em]" style={{color:"var(--muted)"}}>{user.role.toLowerCase()}</div></div><span className="font-mono text-[10px]" style={{color:"var(--accent)"}}>ID</span></Link>
        <button onClick={async () => { await logout(); router.push("/"); }} className="flex w-full items-center gap-3 px-3 py-2 text-sm" style={{color:"var(--muted)"}}><LogOut size={15}/>Sign out</button>
      </div>
    </aside>
    <main className="pb-24 lg:pb-0">
      <header className="flex h-20 items-center justify-between border-b px-4 lg:hidden" style={{borderColor:"var(--line)",background:"var(--canvas)"}}><Logo/><div className="flex items-center gap-2"><ThemeToggle compact/><Link href={`/profile/${user.id}`} className="grid h-9 w-9 place-items-center text-xs font-bold" style={{background:"var(--ink)",color:"var(--canvas)"}}>{user.name.slice(0, 2).toUpperCase()}</Link></div></header>
      <div className="mx-auto max-w-[1540px] p-4 sm:p-7 lg:p-10">{children}</div>
    </main>
    <nav className="fixed inset-x-3 bottom-3 z-50 flex items-center justify-around border p-2 shadow-2xl lg:hidden" style={{borderColor:"var(--line)",background:"var(--surface)"}}>
      {nav.slice(0, 5).map((item) => <Link key={item.href} href={item.href} aria-label={item.label} className="grid h-11 w-11 place-items-center" style={pathname.startsWith(item.href)?{background:"var(--accent)",color:"white"}:{color:"var(--muted)"}}><item.icon size={18}/></Link>)}
    </nav>
  </div>;
}
