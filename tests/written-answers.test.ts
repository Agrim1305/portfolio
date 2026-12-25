/* Aris's written answers may not say a number his notes don't. Each is
   checked against the notes for its own section, not the whole file, where
   almost any small number turns up somewhere. */

import assert from "node:assert/strict";
import { test } from "node:test";
import { loadKnowledgeBase } from "../src/lib/aris.ts";
import { engineeringAsKnowledge } from "../src/lib/engineering.ts";
import { projectAsKnowledge, projects } from "../src/lib/projects.ts";
import { moreProjects, sections } from "../src/lib/sections.ts";
import { GENERAL, ON_SECTION, OPENERS } from "../src/lib/written-answers.ts";

const kb = loadKnowledgeBase();
/* One part of the notes: from a heading, or a FAQ's question, to the next. */
function part(heading: string) {
  const from = kb.indexOf(heading);
  assert.ok(from >= 0, `no ${heading} in the notes`);
  const rest = kb.slice(from + heading.length);
  return rest.slice(0, rest.search(heading.startsWith("**") ? /\n\*\*|\n## / : heading.startsWith("### ") ? /\n##/ : /\n## /));
}
/* A project's notes, and the number its own section shows. */
const project = (slug: string) => {
  const p = projects.find((p) => p.slug === slug)!;
  return `${projectAsKnowledge(p)} ${p.screen.number.value}`;
};

const NOTES: Record<string, string> = {
  experience: part("### AI Software Engineering Intern, Viemo Capital"),
  "p-decision-guard": project("decision-guard"),
  "p-metaplay": project("metaplay"),
  "p-pathfinder": project("pathfinder"),
  "p-adelaide-rising-stars": part("## About"),
  more: `${moreProjects.length} ${moreProjects.map((p) => project(p.slug)).join("\n")}`,
  checks: `5 ${engineeringAsKnowledge()} ${project("concurrent-video-player")}`,
  skills: "3", // the three it goes on to name
  certs: part("## Certifications"),
  mentorship: part("## Mentorship"),
  court: part("### President, Adelaide University Tennis Club") + part("### Tennis Coach"),
  about: part("## Identity & Status"),
  contact: part("## Contact"),
};

const WORDS = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen".split(" ");
/* Every number in a text, as digits. "One" is left out: it is mostly a
   pronoun. */
function numbers(text: string) {
  const digits = text.match(/\d+(?:[.,]\d+)*/g) ?? [];
  const words = (text.toLowerCase().match(/[a-z]+/g) ?? []).map((w) => WORDS.indexOf(w)).filter((n) => n >= 0 && n !== 1);
  return new Set([...digits.map((n) => n.replace(/,/g, "")), ...words.map(String)]);
}
const check = (text: string, notes: string, name: string) => {
  const known = numbers(notes);
  assert.deepEqual([...numbers(text)].filter((n) => !known.has(n)), [], `${name}: not in his notes`);
};

test("every section but the first has its written answers, and no other does", () => {
  assert.deepEqual(Object.keys(ON_SECTION), sections.slice(1).map((s) => s.id));
  assert.deepEqual(Object.keys(NOTES), Object.keys(ON_SECTION));
});

for (const [id, { simple, questions }] of Object.entries(ON_SECTION)) {
  test(`the numbers in the answers on ${id} are in his notes for it`, () => {
    check(simple, NOTES[id], "Explain it simply");
    for (const { q, a } of questions) check(`${q} ${a}`, NOTES[id], q);
  });
}

test("so are the ones on the first screen", () => {
  check(OPENERS[0].a, NOTES.experience, OPENERS[0].q);
  check(OPENERS[1].a, project("adelaide-rising-stars"), OPENERS[1].q);
  check(GENERAL[0].a, part("**What's your strongest project and why?**"), GENERAL[0].q);
  check(GENERAL[1].a, part("## Contact"), GENERAL[1].q);
  check(GENERAL[2].a, part("**What are you looking for in a graduate role?**"), GENERAL[2].q);
});

test("the academy's dated clicks read as they do in his notes", () => {
  const words = (s: string) => s.replace(/\s+/g, " ");
  const said = ON_SECTION["p-adelaide-rising-stars"].questions[0].a.match(/from \d+ in .*December/)![0];
  assert.equal(said, "from 20 in the 28 days to 10 October to 83 in the 28 days to 22 December");
  assert.ok(words(kb).includes(said));
});

test("a wrong number is caught", () => {
  assert.throws(() => check("It raised eleven warnings.", NOTES["p-decision-guard"], "made up"));
  assert.throws(() => check("8 of 11 were right.", NOTES["p-decision-guard"], "made up"));
});

test("the notes compare Agrim with nobody", () => {
  assert.doesNotMatch(kb, /\b(most|other|many|typical) (graduates|students|developers|candidates)\b/i);
});

test("the notes have every part filled in, and no dashes", () => {
  assert.ok(!kb.includes("{{"));
  // It has had outages since, so it only "first went live" then.
  assert.doesNotMatch(kb, /live since June/i);
  const written = JSON.stringify([ON_SECTION, OPENERS, GENERAL]);
  assert.doesNotMatch(written, /[–—]|Aurivox/);
});
