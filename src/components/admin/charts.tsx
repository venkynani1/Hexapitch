"use client";
import * as React from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Table2, BarChart3 } from "lucide-react";

const tick = { fill: "rgb(var(--muted))", fontSize: 12 };
const tooltipStyle = { contentStyle: { background: "rgb(var(--surface))", border: "1px solid rgb(var(--line))", borderRadius: 12, color: "rgb(var(--fg))", fontSize: 13 }, labelStyle: { color: "rgb(var(--muted))" }, cursor: { fill: "rgb(var(--surface2))", stroke: "rgb(var(--line))" } };
const VIZ = ["var(--viz-1)", "var(--viz-2)", "var(--viz-3)"];

type Row = Record<string, string | number | null>;

/** Wraps a chart with a "view as table" toggle so data is never colour-only. */
function WithTable({ rows, cols, children, height }: { rows: Row[]; cols: { key: string; label: string }[]; children: React.ReactNode; height: number }) {
  const [table, setTable] = React.useState(false);
  return (
    <div>
      <div className="flex justify-end -mt-1 mb-1">
        <button onClick={() => setTable(!table)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted hover:bg-surface2 hover:text-fg">{table ? <><BarChart3 className="h-3.5 w-3.5" />Chart</> : <><Table2 className="h-3.5 w-3.5" />Table</>}</button>
      </div>
      {table ? (
        <div className="overflow-auto" style={{ maxHeight: height }}>
          <table className="w-full text-sm"><thead><tr>{cols.map((c) => <th key={c.key} className="text-left font-medium text-muted px-2 py-1.5 border-b border-line">{c.label}</th>)}</tr></thead>
            <tbody>{rows.map((r, i) => <tr key={i}>{cols.map((c) => <td key={c.key} className="px-2 py-1.5 border-b border-line/50 tabular-nums">{r[c.key] ?? "—"}</td>)}</tr>)}</tbody></table>
        </div>
      ) : <div style={{ height }}>{children}</div>}
    </div>
  );
}

export function TrendChart({ data, x, series, height = 240 }: { data: Row[]; x: string; series: { key: string; label: string }[]; height?: number }) {
  return (
    <WithTable rows={data} cols={[{ key: x, label: "Date" }, ...series.map((s) => ({ key: s.key, label: s.label }))]} height={height}>
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>{series.map((s, i) => <linearGradient key={s.key} id={`g-${s.key}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={VIZ[i]} stopOpacity={0.28} /><stop offset="1" stopColor={VIZ[i]} stopOpacity={0} /></linearGradient>)}</defs>
          <CartesianGrid stroke="var(--viz-grid)" vertical={false} />
          <XAxis dataKey={x} tick={tick} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
          <YAxis tick={tick} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip {...tooltipStyle} />
          {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12, color: "rgb(var(--muted))" }} />}
          {series.map((s, i) => <Area key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={VIZ[i]} strokeWidth={2} fill={`url(#g-${s.key})`} dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: "rgb(var(--surface))" }} />)}
        </AreaChart>
      </ResponsiveContainer>
    </WithTable>
  );
}

export function BarsChart({ data, x, series, height = 260, horizontal, xLabel = "Name" }: { data: Row[]; x: string; series: { key: string; label: string }[]; height?: number; horizontal?: boolean; xLabel?: string }) {
  return (
    <WithTable rows={data} cols={[{ key: x, label: xLabel }, ...series.map((s) => ({ key: s.key, label: s.label }))]} height={height}>
      <ResponsiveContainer>
        <BarChart data={data} layout={horizontal ? "vertical" : "horizontal"} margin={{ top: 8, right: 12, left: horizontal ? 8 : -18, bottom: 0 }} barGap={2} barCategoryGap="28%">
          <CartesianGrid stroke="var(--viz-grid)" horizontal={!horizontal} vertical={!!horizontal} />
          {horizontal ? (
            <><XAxis type="number" tick={tick} tickLine={false} axisLine={false} allowDecimals={false} /><YAxis type="category" dataKey={x} tick={tick} tickLine={false} axisLine={false} width={150} /></>
          ) : (
            <><XAxis dataKey={x} tick={tick} tickLine={false} axisLine={false} interval={0} /><YAxis tick={tick} tickLine={false} axisLine={false} allowDecimals={false} /></>
          )}
          <Tooltip {...tooltipStyle} />
          {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
          {series.map((s, i) => <Bar key={s.key} dataKey={s.key} name={s.label} fill={VIZ[i]} radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={28} />)}
        </BarChart>
      </ResponsiveContainer>
    </WithTable>
  );
}

/** Funnel as labelled horizontal bars — each stage shows count and % of the first stage. */
export function Funnel({ stages }: { stages: { stage: string; value: number }[] }) {
  const max = stages[0]?.value || 1;
  return (
    <ol className="space-y-2.5">
      {stages.map((s) => (
        <li key={s.stage}>
          <div className="flex justify-between text-sm"><span>{s.stage}</span><span className="tabular-nums text-muted">{s.value.toLocaleString()} · {Math.round((s.value / max) * 100)}%</span></div>
          <div className="mt-1 h-3 rounded-full bg-surface2 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${(s.value / max) * 100}%`, background: "var(--viz-1)" }} /></div>
        </li>
      ))}
    </ol>
  );
}
