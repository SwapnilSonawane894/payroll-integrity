import { trustLabel } from "@/lib/utils";
import type { TrustState } from "@/lib/types";

export function TrustStateBadge({ state }: { state: TrustState }) {
  const tone = state === "GREEN" ? "trust-green" : state === "AMBER" ? "trust-amber" : state === "RED" ? "trust-red" : "";
  return <span className={`status-pill ${tone}`}>{trustLabel(state)}</span>;
}
