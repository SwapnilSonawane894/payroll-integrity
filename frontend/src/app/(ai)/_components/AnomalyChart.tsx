"use client";

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

/** Severity colours come from CSS variables defined in globals.css. */
export function severityColor(label: string): string {
  const key = label.toLowerCase();
  if (/critical|high|severe/.test(key)) return "var(--chart-red)";
  if (/medium|moderate/.test(key)) return "var(--chart-orange)";
  if (/low|minor/.test(key)) return "var(--chart-cyan)";
  return "var(--chart-gray)";
}

export function AnomalyChart({ severity }: { severity: Record<string, number> }) {
  const data = Object.entries(severity).map(([name, value]) => ({ name, value }));
  if (!data.length) return <div className="empty-state"><h3 className="empty-title">Severity is clear</h3><p className="empty-copy">The report contains no severity breakdown.</p></div>;
  return <div className="chart-container" role="img" aria-label="Anomalies detected by severity">
    <ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{ top: 4, right: 8, bottom: 2, left: -18 }}>
      <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
      <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: "var(--chart-axis)" }} tick={{ fill: "var(--chart-tick)", fontSize: 11 }} />
      <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "var(--chart-tick)", fontSize: 11 }} />
      <Tooltip cursor={{ fill: "var(--panel-strong)" }} contentStyle={{ border: "1px solid var(--line-input)", borderRadius: 2, fontSize: 12, background: "var(--paper)" }} />
      <Bar dataKey="value" name="Anomalies" radius={[2, 2, 0, 0]} barSize={36} isAnimationActive={false}>
        {data.map((entry) => <Cell key={entry.name} fill={severityColor(entry.name)} />)}
      </Bar>
    </BarChart></ResponsiveContainer>
  </div>;
}
