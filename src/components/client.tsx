"use client";
import * as React from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { X, Moon, Sun, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { api } from "@/lib/client";
import { Button, buttonClass } from "./ui";

// ───────────── Toasts ─────────────
type Toast = { id: number; text: string; tone: "ok" | "err" };
const ToastCtx = React.createContext<(text: string, tone?: "ok" | "err") => void>(() => {});
export const useToast = () => React.useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<Toast[]>([]);
  const push = React.useCallback((text: string, tone: "ok" | "err" = "ok") => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, text, tone }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed z-[100] bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 flex flex-col gap-2 w-[min(92vw,420px)]" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={cn("rounded-xl px-4 py-3 text-sm font-medium shadow-xl border", t.tone === "ok" ? "bg-navy-800 text-white border-brand-500/40" : "bg-rose-600 text-white border-rose-400")}>
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/** Wraps an async action with loading state, error toast and router refresh. */
export function useAction() {
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const run = React.useCallback(
    async <T,>(fn: () => Promise<T>, opts: { success?: string; refresh?: boolean } = {}) => {
      setBusy(true);
      try {
        const r = await fn();
        if (opts.success) toast(opts.success);
        if (opts.refresh !== false) router.refresh();
        return r;
      } catch (e) {
        toast((e as Error).message, "err");
        return undefined;
      } finally {
        setBusy(false);
      }
    },
    [toast, router],
  );
  return { busy, run };
}

/** One-click API action button with optional confirmation. */
export function ActionButton({ method = "POST", url, body, confirm, success, children, variant, size, className, onDone, disabled }: {
  method?: string; url: string; body?: unknown; confirm?: string; success?: string; children: React.ReactNode;
  variant?: "primary" | "secondary" | "ghost" | "danger" | "cyan"; size?: "sm" | "md" | "lg"; className?: string; onDone?: (r: unknown) => void; disabled?: boolean;
}) {
  const { busy, run } = useAction();
  return (
    <Button type="button" variant={variant} size={size} className={className} disabled={busy || disabled}
      onClick={async () => {
        if (confirm && !window.confirm(confirm)) return;
        const r = await run(() => api(method, url, body), { success });
        if (r !== undefined) onDone?.(r);
      }}>
      {busy && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </Button>
  );
}

// ───────────── Modal ─────────────
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open, onClose]);
  if (!open || !mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end md:items-center justify-center bg-black/60 backdrop-blur-sm p-0 md:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cn("w-full bg-surface border border-line rounded-t-3xl md:rounded-2xl shadow-2xl max-h-[92vh] overflow-y-auto", wide ? "md:max-w-3xl" : "md:max-w-lg")}>
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 border-b border-line bg-surface">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-surface2" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function ModalButton({ label, title, children, variant = "primary", size, wide }: { label: React.ReactNode; title: string; children: (close: () => void) => React.ReactNode; variant?: "primary" | "secondary" | "ghost" | "danger" | "cyan"; size?: "sm" | "md" | "lg"; wide?: boolean }) {
  const [open, setOpen] = React.useState(false);
  const close = React.useCallback(() => setOpen(false), []);
  return (
    <>
      <button type="button" className={buttonClass(variant, size)} onClick={() => setOpen(true)}>{label}</button>
      <Modal open={open} onClose={close} title={title} wide={wide}>{open && children(close)}</Modal>
    </>
  );
}

// ───────────── Tabs ─────────────
export function Tabs({ tabs, initial }: { tabs: { key: string; label: React.ReactNode; content: React.ReactNode }[]; initial?: string }) {
  const [active, setActive] = React.useState(initial ?? tabs[0]?.key);
  return (
    <div>
      <div role="tablist" className="flex gap-1 overflow-x-auto scrollbar-none border-b border-line mb-4">
        {tabs.map((t) => (
          <button key={t.key} role="tab" aria-selected={active === t.key} onClick={() => setActive(t.key)}
            className={cn("px-3 py-2 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition-colors", active === t.key ? "border-brand-500 text-fg" : "border-transparent text-muted hover:text-fg")}>
            {t.label}
          </button>
        ))}
      </div>
      {tabs.find((t) => t.key === active)?.content}
    </div>
  );
}

// ───────────── Theme ─────────────
export function ThemeToggle({ className }: { className?: string }) {
  const [dark, setDark] = React.useState(true);
  React.useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);
  return (
    <button type="button" aria-label="Toggle light or dark mode" className={cn("rounded-xl p-2 hover:bg-surface2 text-muted hover:text-fg", className)}
      onClick={() => {
        const next = !dark;
        setDark(next);
        document.documentElement.classList.toggle("dark", next);
        try { localStorage.setItem("hv-theme", next ? "dark" : "light"); } catch {}
      }}>
      {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}

/** Polls a JSON endpoint; pauses when the tab is hidden; backs off on network failure. */
export function usePoll<T>(url: string | null, intervalMs = 1500) {
  const [data, setData] = React.useState<T | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [offline, setOffline] = React.useState(false);
  const fetchNow = React.useCallback(async () => {
    if (!url) return;
    try {
      const r = await api<T>("GET", url);
      setData(r); setError(null); setOffline(false);
    } catch (e) {
      if ((e as { status?: number }).status) setError((e as Error).message);
      else setOffline(true);
    }
  }, [url]);
  React.useEffect(() => {
    if (!url) return;
    let alive = true;
    let t: ReturnType<typeof setTimeout>;
    const loop = async () => {
      if (!alive) return;
      if (document.visibilityState === "visible") await fetchNow();
      t = setTimeout(loop, offline ? intervalMs * 3 : intervalMs);
    };
    loop();
    return () => { alive = false; clearTimeout(t); };
  }, [url, intervalMs, fetchNow, offline]);
  return { data, error, offline, refresh: fetchNow };
}

/** Countdown synced to server time. */
export function useCountdown(endsAt: number | null | undefined, serverNow?: number) {
  const offset = React.useRef(0);
  React.useEffect(() => { if (serverNow) offset.current = serverNow - Date.now(); }, [serverNow]);
  const [now, setNow] = React.useState(Date.now());
  React.useEffect(() => {
    if (!endsAt) return;
    const i = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(i);
  }, [endsAt]);
  if (!endsAt) return null;
  return Math.max(0, endsAt - (now + offset.current));
}

export function MultiSelect({ options, value, onChange, placeholder }: { options: { id: string; name: string }[]; value: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  return (
    <div className="flex flex-wrap gap-1.5 rounded-xl border border-line bg-surface p-2 min-h-10">
      {options.length === 0 && <span className="text-xs text-muted px-1">{placeholder ?? "None available"}</span>}
      {options.map((o) => {
        const on = value.includes(o.id);
        return (
          <button type="button" key={o.id} onClick={() => onChange(on ? value.filter((v) => v !== o.id) : [...value, o.id])}
            className={cn("rounded-full px-2.5 py-1 text-xs border transition-colors", on ? "bg-brand-500 text-white border-brand-500" : "border-line text-muted hover:text-fg")}>
            {o.name}
          </button>
        );
      })}
    </div>
  );
}

export function RefreshOnFocus() {
  const router = useRouter();
  React.useEffect(() => {
    const f = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, [router]);
  return null;
}
