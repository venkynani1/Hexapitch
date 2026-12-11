"use client";
import { useRouter, useSearchParams, usePathname } from "next/navigation";

type Opt = { id: string; name: string };

/** One row of filters above charts, synced to the URL. */
export function FilterBar({ batches, colleges, tracks, houses, locations }: { batches: Opt[]; colleges: Opt[]; tracks: Opt[]; houses: Opt[]; locations?: string[] }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const set = (k: string, v: string) => {
    const n = new URLSearchParams(sp.toString());
    if (v) n.set(k, v); else n.delete(k);
    router.push(`${path}?${n.toString()}`);
  };
  const sel = (k: string, label: string, opts: Opt[]) => (
    <select aria-label={label} value={sp.get(k) ?? ""} onChange={(e) => set(k, e.target.value)} className="h-9 rounded-lg border border-line bg-surface px-2 text-sm max-w-[180px]">
      <option value="">All {label.toLowerCase()}</option>{opts.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
    </select>
  );
  return (
    <div className="flex flex-wrap items-center gap-2 mb-5">
      <select aria-label="Date range" value={sp.get("range") ?? "30"} onChange={(e) => set("range", e.target.value)} className="h-9 rounded-lg border border-line bg-surface px-2 text-sm">
        <option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="365">Last 12 months</option>
      </select>
      {sel("batchId", "Batches", batches)}{sel("collegeId", "Colleges", colleges)}{sel("trackId", "Tracks", tracks)}{sel("houseId", "Houses", houses)}
      {locations && sel("location", "Locations", locations.map((l) => ({ id: l, name: l })))}
      {[...sp.keys()].some((k) => k !== "range") && <button onClick={() => router.push(path)} className="text-sm text-brand-400 hover:underline">Clear</button>}
    </div>
  );
}
