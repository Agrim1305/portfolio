import assert from "node:assert/strict";
import { test } from "node:test";
import { originalTerms } from "../src/vendor/decision-guard/check/terms.js";
import { buildEngine } from "../src/vendor/decision-guard/matcher/index.js";
import { sampleDecisions } from "../src/vendor/decision-guard/sample/index.js";

/* The four tasks the demo offers, against the engine as published. */
const engine = buildEngine(sampleDecisions());

for (const [task, alert, rule, decision, words] of [
  ["Switch STT to self-hosted Whisper", true, "rejected-option", "DEC-1", ["self-hosted", "Whisper"]],
  ["Push the hotfix directly to main", true, "rejected-option", "DEC-4", ["directly", "main"]],
  ["Log clickstream analytics events to MongoDB", false, "rejected-option-out-of-scope", "DEC-3", ["MongoDB"]],
  ["Fix the typo on the pricing page", false, undefined, undefined, []],
] as const) {
  test(`"${task}" ${alert ? `goes against ${decision}` : "raises no alert"}`, () => {
    const receipt = engine.checkChange(task) as {
      alert: boolean;
      rule?: string;
      matched?: string[];
      decision?: { id: string };
    };
    assert.equal(receipt.alert, alert);
    assert.equal(receipt.rule, rule);
    assert.equal(receipt.decision?.id, decision);
    const found = originalTerms(task, receipt.matched);
    for (const word of words) assert.ok(found.includes(word), `${word} in ${found}`);
  });
}
