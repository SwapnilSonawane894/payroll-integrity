"use client";

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

function severityColor(label: string): string {
  const key = label.toLowerCase();
  if (key.includes("critical") || key.includes("high") || key.includes("severe")) return "#d8524f";
  if (key.includes("medium") || key.includes("moderate")) return "#e98e2e";
  if (key.includes("low") || key.includes("minor")) return "#61a9bd";
  return "#979797";
}

export function AnomalyChart({ severity }: { severity: Record<string, number> }) {
  const data = Object.entries(severity).map(([name, value]) => ({ name, value }));
  if (!data.length) return <div className="empty-state"><h3 className="empty-title">Severity is clear</h3><p className="empty-copy">The report contains no severity breakdown.</p></div>;
  return <div className="chart-container" role="img" aria-label="Anomalies detected by severity">
    <ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{ top: 4, right: 8, bottom: 2, left: -18 }}>
      <CartesianGrid vertical={false} stroke="#e2e5e5" />
      <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: "#cfd4d5" }} tick={{ fill: "#687076", fontSize: 10 }} />
      <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "#687076", fontSize: 10 }} />
      <Tooltip cursor={{ fill: "#eef0f0" }} contentStyle={{ border: "1px solid #d9ddde", borderRadius: 2, fontSize: 11 }} />
      <Bar dataKey="value" name="Anomalies" radius={[2, 2, 0, 0]} barSize={36} isAnimationActive={false}>
        {data.map((entry) => <Cell key={entry.name} fill={severityColor(entry.name)} />)}
      </Bar>
    </BarChart></ResponsiveContainer>
  </div>;
}
