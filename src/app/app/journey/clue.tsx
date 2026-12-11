"use client";
import { api } from "@/lib/client";
import { useToast } from "@/components/client";
import { useRouter } from "next/navigation";

/** A faint hex in the passport cover. Curious candidates who tap it discover a hidden mission. */
export function ClueHex() {
  const toast = useToast();
  const router = useRouter();
  return (
    <button aria-label="A strange signal" title="…" onClick={async () => {
      try {
        const r = await api<{ found: string[] }>("POST", "/api/missions/clue", { clue: "genesis-signal" });
        toast(r.found.length ? `Signal decoded! Hidden mission unlocked: ${r.found.join(", ")}` : "The signal is quiet… for now.");
        if (r.found.length) router.push("/app/missions");
      } catch (e) { toast((e as Error).message, "err"); }
    }} className="hex absolute right-6 bottom-6 h-5 w-5 bg-cyan-300/15 hover:bg-cyan-300/60 transition-colors" />
  );
}
