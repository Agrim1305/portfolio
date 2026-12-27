import assert from "node:assert/strict";
import { test } from "node:test";
import { markTicket, score, tickets } from "../src/lib/blind-test.ts";

// eval/HOLDOUT_LOG.md, "Blind run 1": 10 alerts, 8 right, 15 real conflicts,
// and 1 false alert on the 15 tickets with no conflict.
test("the blind test in the browser gives the result Decision Guard published", () => {
  assert.equal(tickets.length, 30);
  const marks = tickets.map(markTicket);
  assert.deepEqual(score(marks), { right: 8, warnings: 10, conflicts: 15 });
  assert.equal(marks.filter((m) => m === "quiet").length, 14);
});
