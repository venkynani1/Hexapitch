import { Check } from "lucide-react";
import { cn, fmtDate } from "@/lib/utils";

type M = { key: string; title: string; done: boolean; at: Date | null; note: string };

/** Vertical milestone path. Confirmed steps glow; pending ones are outlined. */
export function JourneyPath({ milestones, compact }: { milestones: M[]; compact?: boolean }) {
  const current = milestones.findIndex((m) => !m.done);
  return (
    <ol className="relative">
      {milestones.map((m, i) => (
        <li key={m.key} className="relative flex gap-4 pb-6 last:pb-0">
          {i < milestones.length - 1 && <span className={cn("absolute left-[15px] top-8 bottom-0 w-0.5", m.done ? "bg-gradient-to-b from-brand-500 to-cyan-400" : "bg-line")} aria-hidden="true" />}
          <span className={cn("hex relative z-10 grid h-8 w-8 shrink-0 place-items-center text-xs font-bold",
            m.done ? "bg-gradient-to-br from-brand-500 to-cyan-400 text-white" : i === current ? "bg-surface2 text-cyan-400 ring-2 ring-cyan-400" : "bg-surface2 text-muted")}>
            {m.done ? <Check className="h-4 w-4" /> : i + 1}
          </span>
          <div className="min-w-0 pt-1">
            <p className={cn("font-semibold", !m.done && "text-muted")}>{m.title}{i === current && <span className="ml-2 text-xs font-medium text-cyan-400">You are here</span>}</p>
            {!compact && <p className="text-sm text-muted mt-0.5">{m.note}</p>}
            {m.done && m.at && <p className="text-xs text-muted mt-0.5">{fmtDate(m.at, false)}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
