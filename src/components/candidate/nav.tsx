"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";
import { Home, Compass, Gamepad2, Radio, Target, BookOpen, Users, Trophy, Gift, Map, Bell, User, MoreHorizontal, LogOut, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { api } from "@/lib/client";
import { ThemeToggle } from "../client";
import { Logo } from "../brand";

const NAV = [
  { href: "/app", label: "Home", icon: Home },
  { href: "/app/explore", label: "Explore", icon: Compass },
  { href: "/app/play", label: "Play Arena", icon: Gamepad2 },
  { href: "/app/live", label: "Live Events", icon: Radio },
  { href: "/app/missions", label: "Missions", icon: Target },
  { href: "/app/learn", label: "Learning Hub", icon: BookOpen },
  { href: "/app/community", label: "Community", icon: Users },
  { href: "/app/leaderboards", label: "Leaderboards", icon: Trophy },
  { href: "/app/rewards", label: "Rewards Vault", icon: Gift },
  { href: "/app/journey", label: "My Journey", icon: Map },
  { href: "/app/notifications", label: "Notifications", icon: Bell },
  { href: "/app/profile", label: "Profile", icon: User },
];
const MOBILE = ["/app", "/app/explore", "/app/play", "/app/missions"];

const active = (path: string, href: string) => (href === "/app" ? path === "/app" : path.startsWith(href));

async function logout() {
  await api("POST", "/api/auth/logout").catch(() => {});
  window.location.href = "/login";
}

export function CandidateNav({ unread, children }: { unread: number; children: React.ReactNode }) {
  const path = usePathname();
  const [more, setMore] = React.useState(false);
  React.useEffect(() => setMore(false), [path]);
  const badge = (href: string) => href === "/app/notifications" && unread > 0 && (
    <span className="ml-auto rounded-full bg-cyan-400 text-navy-950 text-[11px] font-bold px-1.5 min-w-5 text-center">{unread > 99 ? "99+" : unread}</span>
  );
  return (
    <div className="min-h-screen md:pl-64">
      <div className="aurora" /><div className="hexgrid" />
      <aside className="hidden md:flex fixed inset-y-0 left-0 w-64 flex-col border-r border-line bg-surface/70 backdrop-blur-xl">
        <div className="px-5 py-5"><Link href="/app"><Logo /></Link></div>
        <nav className="flex-1 overflow-y-auto px-3 space-y-0.5" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={active(path, n.href) ? "page" : undefined}
              className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors", active(path, n.href) ? "bg-brand-500/15 text-fg" : "text-muted hover:text-fg hover:bg-surface2")}>
              <n.icon className={cn("h-[18px] w-[18px]", active(path, n.href) && "text-brand-400")} />{n.label}{badge(n.href)}
            </Link>
          ))}
        </nav>
        <div className="flex items-center justify-between border-t border-line px-3 py-3">
          <ThemeToggle />
          <button onClick={logout} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-muted hover:text-fg hover:bg-surface2"><LogOut className="h-4 w-4" />Sign out</button>
        </div>
      </aside>

      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between px-4 h-14 border-b border-line bg-bg/80 backdrop-blur-xl">
        <Link href="/app"><Logo size={28} id="lg-m" /></Link>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <Link href="/app/notifications" className="relative rounded-xl p-2 text-muted hover:text-fg" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}>
            <Bell className="h-5 w-5" />
            {unread > 0 && <span className="absolute top-1 right-1 h-2.5 w-2.5 rounded-full bg-cyan-400" />}
          </Link>
        </div>
      </header>

      <main className="px-4 md:px-8 py-5 md:py-8 pb-28 md:pb-10 max-w-6xl mx-auto">{children}</main>

      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-line bg-surface/95 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]" aria-label="Main">
        <div className="grid grid-cols-5">
          {NAV.filter((n) => MOBILE.includes(n.href)).map((n) => (
            <Link key={n.href} href={n.href} className={cn("flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium", active(path, n.href) ? "text-brand-400" : "text-muted")}>
              <n.icon className="h-5 w-5" />{n.label.split(" ")[0]}
            </Link>
          ))}
          <button onClick={() => setMore(true)} className="flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium text-muted"><MoreHorizontal className="h-5 w-5" />More</button>
        </div>
      </nav>
      {more && (
        <div className="md:hidden fixed inset-0 z-50 bg-black/60" onClick={() => setMore(false)}>
          <div className="absolute bottom-0 inset-x-0 rounded-t-3xl bg-surface border-t border-line p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-3"><p className="font-display font-semibold">More</p><button onClick={() => setMore(false)} aria-label="Close" className="p-1"><X className="h-5 w-5" /></button></div>
            <div className="grid grid-cols-3 gap-2">
              {NAV.filter((n) => !MOBILE.includes(n.href)).map((n) => (
                <Link key={n.href} href={n.href} className="flex flex-col items-center gap-1.5 rounded-2xl bg-surface2 py-3 text-xs font-medium text-center">
                  <n.icon className="h-5 w-5 text-brand-400" />{n.label}
                </Link>
              ))}
              <button onClick={logout} className="flex flex-col items-center gap-1.5 rounded-2xl bg-surface2 py-3 text-xs font-medium"><LogOut className="h-5 w-5 text-muted" />Sign out</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
