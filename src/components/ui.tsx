import * as React from "react";
import { cn } from "@/lib/utils";

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "cyan";
  size?: "sm" | "md" | "lg";
};

export const buttonClass = (variant: ButtonProps["variant"] = "primary", size: ButtonProps["size"] = "md") =>
  cn(
    "inline-flex items-center justify-center gap-2 font-semibold transition-colors disabled:opacity-50 disabled:pointer-events-none select-none whitespace-nowrap",
    size === "sm" && "h-8 px-3 text-sm rounded-lg",
    size === "md" && "h-10 px-4 text-sm rounded-xl",
    size === "lg" && "h-12 px-6 text-base rounded-xl",
    variant === "primary" && "bg-brand-500 text-white hover:bg-brand-600 shadow-[0_6px_24px_-8px_rgba(124,58,237,.8)]",
    variant === "cyan" && "bg-cyan-400 text-navy-950 hover:bg-cyan-300",
    variant === "secondary" && "bg-surface2 text-fg hover:bg-line border border-line",
    variant === "ghost" && "text-fg hover:bg-surface2",
    variant === "danger" && "bg-rose-600 text-white hover:bg-rose-700",
  );

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, ...p }, ref) => (
  <button ref={ref} className={cn(buttonClass(variant, size), className)} {...p} />
));
Button.displayName = "Button";

export function Card({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-2xl border border-line bg-surface/80 backdrop-blur-sm", className)} {...p} />;
}

export function CardHeader({ title, action, sub, className }: { title: React.ReactNode; action?: React.ReactNode; sub?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start justify-between gap-3 px-5 pt-4 pb-2", className)}>
      <div className="min-w-0">
        <h3 className="text-base font-semibold">{title}</h3>
        {sub && <p className="text-sm text-muted mt-0.5">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export const inputClass =
  "w-full h-10 rounded-xl border border-line bg-surface px-3 text-sm text-fg placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-brand-400/60 disabled:opacity-60";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => (
  <input ref={ref} className={cn(inputClass, className)} {...p} />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) => (
  <textarea ref={ref} className={cn(inputClass, "h-auto min-h-[96px] py-2 leading-relaxed", className)} {...p} />
));
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...p }, ref) => (
  <select ref={ref} className={cn(inputClass, "pr-8", className)} {...p} />
));
Select.displayName = "Select";

export function Field({ label, hint, error, children, className }: { label: string; hint?: React.ReactNode; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint && !error && <span className="block text-xs text-muted">{hint}</span>}
      {error && <span className="block text-xs text-rose-500">{error}</span>}
    </label>
  );
}

const tones = {
  default: "bg-surface2 text-fg border-line",
  brand: "bg-brand-500/15 text-brand-400 border-brand-500/30 dark:text-brand-300",
  cyan: "bg-cyan-400/15 text-cyan-600 border-cyan-400/30 dark:text-cyan-300",
  green: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30 dark:text-emerald-300",
  amber: "bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-300",
  red: "bg-rose-500/15 text-rose-600 border-rose-500/30 dark:text-rose-300",
};
export type Tone = keyof typeof tones;

export function Badge({ tone = "default", className, ...p }: React.HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium", tones[tone], className)} {...p} />;
}

export function Progress({ value, className, barClass }: { value: number; className?: string; barClass?: string }) {
  return (
    <div className={cn("h-2 w-full rounded-full bg-surface2 overflow-hidden", className)} role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full bg-gradient-to-r from-brand-500 to-cyan-400 transition-[width] duration-700", barClass)} style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </div>
  );
}

export function Empty({ icon, title, body, action }: { icon?: React.ReactNode; title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center text-center px-6 py-12 gap-3">
      {icon && <div className="hex grid place-items-center h-14 w-14 bg-surface2 text-brand-400">{icon}</div>}
      <p className="font-display text-lg font-semibold">{title}</p>
      {body && <p className="text-sm text-muted max-w-sm">{body}</p>}
      {action}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("relative overflow-hidden rounded-xl bg-surface2", className)}><div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/10 to-transparent" /></div>;
}

export function Stat({ label, value, sub, className }: { label: string; value: React.ReactNode; sub?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-2xl border border-line bg-surface p-4", className)}>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 font-display text-2xl font-semibold tabular-nums">{value}</p>
      {sub && <p className="text-xs text-muted mt-1">{sub}</p>}
    </div>
  );
}

export function PageTitle({ title, sub, action }: { title: string; sub?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold">{title}</h1>
        {sub && <p className="text-muted mt-1 text-sm md:text-base">{sub}</p>}
      </div>
      {action && <div className="flex flex-wrap gap-2">{action}</div>}
    </div>
  );
}

export function Table({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-x-auto rounded-2xl border border-line bg-surface", className)}>
      <table className="w-full text-sm">{children}</table>
    </div>
  );
}
export const Th = ({ children, className }: { children?: React.ReactNode; className?: string }) => <th className={cn("text-left font-medium text-muted px-3 py-2.5 border-b border-line whitespace-nowrap", className)}>{children}</th>;
export const Td = ({ children, className, colSpan }: { children?: React.ReactNode; className?: string; colSpan?: number }) => <td colSpan={colSpan} className={cn("px-3 py-2.5 border-b border-line/60 align-middle", className)}>{children}</td>;

const statusTone: Record<string, Tone> = {
  DRAFT: "default", SCHEDULED: "cyan", REGISTRATION_OPEN: "green", REGISTRATION_CLOSED: "amber", LIVE: "red", COMPLETED: "brand", RESULTS_PUBLISHED: "brand", ARCHIVED: "default",
  ACTIVE: "green", INVITED: "amber", DISABLED: "red", PENDING: "amber", APPROVED: "cyan", FULFILLED: "green", REJECTED: "red", CANCELLED: "default",
  SENT: "green", OUTBOX: "cyan", FAILED: "red", QUEUED: "amber", OPEN: "amber", ACTIONED: "green", DISMISSED: "default",
  SUBMITTED: "cyan", UNDER_REVIEW: "amber", SCORED: "green", REGISTERED: "green", WAITLISTED: "amber",
};
export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <Badge tone={statusTone[status] ?? "default"}>{label ?? status.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase())}</Badge>;
}
