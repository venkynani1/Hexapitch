"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard, Users, Upload, UsersRound, CalendarDays, Sparkles, Gamepad2, ListChecks, Target, Shield, Flame, BookOpen, ClipboardCheck, MessageSquareWarning,
  Gift, Megaphone, LineChart, Star, Wallet, FileSpreadsheet, Plug, UserCog, KeyRound, ScrollText, Settings, Bot, Radio, Medal, PanelLeftClose, PanelLeft, Search, LogOut, Command,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { api } from "@/lib/client";
import { Logo } from "../brand";
import { ThemeToggle } from "../client";

type Item = { href: string; label: string; icon: typeof Users; perm?: string | string[] };
const GROUPS: { title: string; items: Item[] }[] = [
  { title: "Overview", items: [{ href: "/admin", label: "Overview", icon: LayoutDashboard, perm: "analytics.view" }, { href: "/admin/live", label: "Live control room", icon: Radio, perm: "activities.host" }] },
  { title: "Candidates", items: [
    { href: "/admin/candidates", label: "Candidates", icon: Users, perm: "candidates.view" }, { href: "/admin/import", label: "Bulk upload", icon: Upload, perm: "candidates.manage" },
    { href: "/admin/groups", label: "Candidate groups", icon: UsersRound, perm: "groups.manage" },
  ] },
  { title: "Engagement", items: [
    { href: "/admin/activities", label: "Activities", icon: Sparkles, perm: "activities.manage" }, { href: "/admin/calendar", label: "Event calendar", icon: CalendarDays, perm: ["activities.manage", "activities.host"] },
    { href: "/admin/games", label: "Game Studio", icon: Gamepad2, perm: "games.manage" }, { href: "/admin/quizzes", label: "Quiz Studio", icon: ListChecks, perm: "quizzes.manage" },
    { href: "/admin/missions", label: "Mission Studio", icon: Target, perm: "missions.manage" }, { href: "/admin/achievements", label: "Achievements", icon: Medal, perm: "missions.manage" },
    { href: "/admin/houses", label: "Houses", icon: Shield, perm: "houses.manage" }, { href: "/admin/seasons", label: "Seasons", icon: Flame, perm: "seasons.manage" },
    { href: "/admin/learning", label: "Learning Hub", icon: BookOpen, perm: "learning.manage" }, { href: "/admin/evaluations", label: "Evaluations", icon: ClipboardCheck, perm: ["evaluations.manage", "evaluations.score"] },
    { href: "/admin/moderation", label: "Community moderation", icon: MessageSquareWarning, perm: "community.moderate" }, { href: "/admin/rewards", label: "Rewards", icon: Gift, perm: ["rewards.manage", "rewards.approve"] },
    { href: "/admin/ai", label: "AI Engagement Studio", icon: Bot, perm: "ai.use" },
  ] },
  { title: "Insights", items: [
    { href: "/admin/communications", label: "Communications", icon: Megaphone, perm: "communications.send" }, { href: "/admin/analytics", label: "Engagement analytics", icon: LineChart, perm: "analytics.view" },
    { href: "/admin/feedback", label: "Feedback", icon: Star, perm: "analytics.view" }, { href: "/admin/budgets", label: "Budgets", icon: Wallet, perm: "budgets.manage" },
    { href: "/admin/reports", label: "Reports", icon: FileSpreadsheet, perm: "analytics.view" },
  ] },
  { title: "Platform", items: [
    { href: "/admin/integrations", label: "Integrations", icon: Plug, perm: "games.manage" }, { href: "/admin/admins", label: "Admin users", icon: UserCog, perm: "admins.manage" },
    { href: "/admin/permissions", label: "Permissions", icon: KeyRound, perm: "permissions.manage" }, { href: "/admin/audit", label: "Audit logs", icon: ScrollText, perm: "audit.view" },
    { href: "/admin/settings", label: "Platform settings", icon: Settings, perm: "settings.manage" },
  ] },
];

const allowed = (perms: string[], p?: string | string[]) => !p || (Array.isArray(p) ? p : [p]).some((x) => perms.includes(x));

export function AdminShell({ user, perms, children }: { user: { name: string; role: string }; perms: string[]; children: React.ReactNode }) {
  const path = usePathname();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobile, setMobile] = React.useState(false);
  const [palette, setPalette] = React.useState(false);
  React.useEffect(() => { try { setCollapsed(localStorage.getItem("hv-admin-collapsed") === "1"); } catch {} }, []);
  React.useEffect(() => setMobile(false), [path]);
  React.useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette((x) => !x); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  const groups = GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => allowed(perms, i.perm)) })).filter((g) => g.items.length);
  const isActive = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));
  const nav = (
    <nav className="flex-1 overflow-y-auto px-2 py-2 space-y-4" aria-label="Admin">
      {groups.map((g) => (
        <div key={g.title}>
          {!collapsed && <p className="px-3 pb-1 text-xs font-medium text-muted">{g.title}</p>}
          {g.items.map((i) => (
            <Link key={i.href} href={i.href} title={collapsed ? i.label : undefined} aria-current={isActive(i.href) ? "page" : undefined}
              className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-sm", isActive(i.href) ? "bg-brand-500/15 text-fg font-medium" : "text-muted hover:bg-surface2 hover:text-fg", collapsed && "justify-center px-0")}>
              <i.icon className="h-4 w-4 shrink-0" />{!collapsed && i.label}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
  return (
    <div className={cn("min-h-screen bg-bg", collapsed ? "lg:pl-16" : "lg:pl-60")}>
      <aside className={cn("hidden lg:flex fixed inset-y-0 left-0 flex-col border-r border-line bg-surface", collapsed ? "w-16" : "w-60")}>
        <div className={cn("flex h-14 items-center border-b border-line", collapsed ? "justify-center" : "px-4")}><Link href="/admin"><Logo size={26} withText={!collapsed} id="lg-admin" /></Link></div>
        {nav}
        <button onClick={() => { setCollapsed(!collapsed); try { localStorage.setItem("hv-admin-collapsed", collapsed ? "0" : "1"); } catch {} }} className="flex items-center justify-center gap-2 border-t border-line py-3 text-sm text-muted hover:text-fg" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
          {collapsed ? <PanelLeft className="h-4 w-4" /> : <><PanelLeftClose className="h-4 w-4" />Collapse</>}
        </button>
      </aside>
      {mobile && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/60" onClick={() => setMobile(false)}>
          <aside className="flex h-full w-72 flex-col bg-surface" onClick={(e) => e.stopPropagation()}>
            <div className="flex h-14 items-center px-4 border-b border-line"><Logo size={26} id="lg-admin-m" /></div>{nav}
          </aside>
        </div>
      )}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur">
        <button className="lg:hidden rounded-lg p-1.5 hover:bg-surface2" onClick={() => setMobile(true)} aria-label="Open navigation"><PanelLeft className="h-5 w-5" /></button>
        <button onClick={() => setPalette(true)} className="flex h-9 flex-1 max-w-md items-center gap-2 rounded-lg border border-line bg-bg px-3 text-sm text-muted hover:border-brand-500/50">
          <Search className="h-4 w-4" /><span className="flex-1 text-left">Search candidates, activities, pages…</span><kbd className="hidden md:inline-flex items-center gap-0.5 rounded border border-line px-1.5 text-xs"><Command className="h-3 w-3" />K</kbd>
        </button>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          <div className="hidden sm:block text-right leading-tight"><p className="text-sm font-medium">{user.name}</p><p className="text-xs text-muted">{user.role.replace("_", " ").toLowerCase()}</p></div>
          <button onClick={async () => { await api("POST", "/api/auth/logout").catch(() => {}); window.location.href = "/login"; }} className="rounded-lg p-2 text-muted hover:bg-surface2 hover:text-fg" aria-label="Sign out"><LogOut className="h-4 w-4" /></button>
        </div>
      </header>
      <main className="p-4 md:p-6 lg:p-8 max-w-[1500px]">{children}</main>
      {palette && <Palette onClose={() => setPalette(false)} items={groups.flatMap((g) => g.items)} />}
    </div>
  );
}

function Palette({ onClose, items }: { onClose: () => void; items: Item[] }) {
  const router = useRouter();
  const [q, setQ] = React.useState("");
  const [results, setResults] = React.useState<{ label: string; sub: string; href: string }[]>([]);
  const [idx, setIdx] = React.useState(0);
  React.useEffect(() => {
    if (q.length < 2) { setResults([]); return; }
    const t = setTimeout(() => api<{ label: string; sub: string; href: string }[]>("GET", `/api/admin/search?q=${encodeURIComponent(q)}`).then(setResults).catch(() => setResults([])), 200);
    return () => clearTimeout(t);
  }, [q]);
  const pages = items.filter((i) => i.label.toLowerCase().includes(q.toLowerCase())).map((i) => ({ label: i.label, sub: "Page", href: i.href }));
  const all = [...pages.slice(0, 6), ...results];
  const go = (href: string) => { onClose(); router.push(href); };
  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center bg-black/50 p-4 pt-[12vh]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl" role="dialog" aria-label="Command palette">
        <div className="flex items-center gap-2 border-b border-line px-4"><Search className="h-4 w-4 text-muted" />
          <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setIdx(0); }} placeholder="Type to search…" className="h-12 flex-1 bg-transparent text-sm outline-none"
            onKeyDown={(e) => { if (e.key === "Escape") onClose(); if (e.key === "ArrowDown") { e.preventDefault(); setIdx(Math.min(idx + 1, all.length - 1)); } if (e.key === "ArrowUp") { e.preventDefault(); setIdx(Math.max(idx - 1, 0)); } if (e.key === "Enter" && all[idx]) go(all[idx].href); }} />
        </div>
        <ul className="max-h-80 overflow-y-auto p-2">
          {all.map((r, i) => <li key={r.href + i}><button onMouseEnter={() => setIdx(i)} onClick={() => go(r.href)} className={cn("flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm", i === idx && "bg-surface2")}><span>{r.label}</span><span className="text-xs text-muted">{r.sub}</span></button></li>)}
          {!all.length && <li className="px-3 py-6 text-center text-sm text-muted">No results</li>}
        </ul>
      </div>
    </div>
  );
}
