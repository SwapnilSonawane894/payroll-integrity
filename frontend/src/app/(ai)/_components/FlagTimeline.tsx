import type { Flag } from "@/lib/types";
import { formatEpochSeconds, parseDetail } from "@/lib/utils";

export function FlagTimeline({ flags, locale, timeZone }: { flags: Flag[]; locale: string; timeZone: string }) {
  if (!flags.length) return <div className="empty-state"><h3 className="empty-title">No active flags</h3><p className="empty-copy">No device flags were returned for this view.</p></div>;
  return <><p className="small muted">Showing the latest {Math.min(flags.length, 12)} of {flags.length} returned flags.</p><div className="timeline">{flags.slice(0, 12).map((flag) => {
    const detail = parseDetail(flag.detail);
    const detailText = typeof detail === "string" ? detail : JSON.stringify(detail);
    return <div className="timeline-item" key={`${flag.sn}-${flag.id}`}><div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}><strong style={{ fontSize: 12 }}>{flag.kind.replaceAll("_", " ")}</strong><span className="small muted">{formatEpochSeconds(flag.ts, locale, timeZone)}</span></div><div className="small muted" style={{ marginTop: 3 }}>Device {flag.sn} · {flag.severity}</div><details style={{ marginTop: 5 }}><summary className="small" style={{ cursor: "pointer" }}>Inspect detail</summary><pre className="mono" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{detailText}</pre></details></div>;
  })}</div></>;
}
