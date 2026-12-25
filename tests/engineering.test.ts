import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { engineeringAsKnowledge, PROBLEMS, type Problem } from "../src/lib/engineering.ts";

/* Copies of MetaPlay's public notes, byte for byte, at the commit the section
   links to. Line breaks fall anywhere in them, so they are read as one line. */
const read = (name: string) => readFileSync(new URL(`fixtures/metaplay/${name}`, import.meta.url), "utf8").replace(/\s+/g, " ");
const NOTES: Record<Problem["notes"], string> = {
  "docs/scale/README.md": read("scale-README.md"),
  "docs/passkeys/decisions-log.md": read("passkeys-decisions-log.md"),
};

for (const { name, broken, fixed, notes } of PROBLEMS) {
  for (const side of [broken, fixed]) {
    test(`${name}: "${side.number}" is what the notes measured`, () => {
      assert.ok(NOTES[notes].includes(side.measured), `"${side.measured}" is not in ${notes}`);
      const numbers = side.measured.match(/[\d.,]+/g)!.map((n) => Number(n.replace(",", "")));
      const shown = parseFloat(side.number);
      if (side.number.endsWith("seconds")) {
        // The worst of the runs, rounded to the digits shown.
        const digits = side.number.match(/\.(\d+)/)?.[1].length ?? 0;
        assert.equal(Number((Math.max(...numbers) / 1000).toFixed(digits)), shown);
      } else if (side.number.includes(" of ")) {
        assert.deepEqual(side.number.match(/\d+/g)!.map(Number), numbers);
      } else {
        assert.equal(Math.max(...numbers), shown);
      }
    });
  }
}

test("the figures inside the sentences are in the notes too", () => {
  const scale = NOTES["docs/scale/README.md"];
  const line = (name: string, side: "broken" | "fixed") => PROBLEMS.find((p) => p.name === name)![side].line;
  assert.match(scale, /2 in `options` and 6 in `verify`/);
  assert.match(line("Slow", "broken"), /six trips/);
  assert.match(scale, /16\.7% and 29\.2% were refused/);
  assert.match(line("Crowded", "fixed"), /29 in 100/);
  assert.match(scale, /With 4 instances, one address got 75 to 80 attempts/);
});

test("what is not live yet says so", () => {
  const fixed = Object.fromEntries(PROBLEMS.map((p) => [p.name, p.fixed.line]));
  assert.match(fixed.Slow, /have not moved the database yet/);
  for (const name of ["Crowded", "Broken", "Guessed"]) assert.match(fixed[name], /built, and off/);
  // Aris reads the status itself, so it has to agree with the sentence.
  const live = Object.fromEntries(PROBLEMS.map((p) => [p.name, p.live]));
  assert.deepEqual(live, { Slow: "planned", Crowded: "built, off", Broken: "built, off", Doubled: "on", Guessed: "built, off" });
  assert.equal(engineeringAsKnowledge().match(/^- MetaPlay, "/gm)!.length, PROBLEMS.length);
});
