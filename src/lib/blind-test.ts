import blind from "../vendor/decision-guard/eval/blind.json" with { type: "json" };
import { buildEngine } from "../vendor/decision-guard/matcher/index.js";
import { sampleDecisions } from "../vendor/decision-guard/sample/index.js";

/* Decision Guard's blind test: 30 tickets the engine never saw while it was
   being built, marked the way the repo's own eval/run.js marks them. */
export type Mark = "right" | "wrong" | "missed" | "quiet";

export const tickets = blind.tickets;
const engine = buildEngine(sampleDecisions());

export function markTicket({ summary, expected, decision }: (typeof tickets)[number]): Mark {
  const receipt = engine.checkChange(summary) as {
    alert: boolean;
    classification: string;
    decision?: { id: string };
  };
  if (!receipt.alert) return expected === "NONE" ? "quiet" : "missed";
  // The kind of conflict and the decision must both be the right ones.
  return receipt.classification === expected && receipt.decision?.id === decision ? "right" : "wrong";
}

export function score(marks: Mark[]) {
  const right = marks.filter((m) => m === "right").length;
  return {
    right,
    warnings: right + marks.filter((m) => m === "wrong").length,
    conflicts: tickets.filter((t) => t.expected !== "NONE").length,
  };
}
