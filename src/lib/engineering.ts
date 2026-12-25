/* The five problems in "How I engineer", all from MetaPlay. Every number is
   from its public notes at this commit; `measured` holds the notes' own words,
   which tests/engineering.test.ts looks up in a copy of them. */
export const METAPLAY = "https://github.com/Agrim1305/Metaplay/blob/facbed5d4c5d74362922a1b918b64ac897d11a39/";

type Side = { number: string; line: string; measured: string };
export type Problem = {
  name: string;
  broken: Side;
  fixed: Side;
  /** What the number counts. */
  counts: string;
  habit: string;
  test: string;
  notes: "docs/scale/README.md" | "docs/passkeys/decisions-log.md";
};

export const PROBLEMS: Problem[] = [
  {
    name: "Slow",
    broken: {
      number: "0.65 seconds",
      line: "The app is in Singapore and its database is in Sydney. The last step of a sign-in makes six trips between them.",
      measured: "590.4 to 654.1 ms",
    },
    fixed: {
      number: "0.017 seconds",
      line: "I measured three fixes. Putting the two side by side won. It is my plan, and I have not moved the database yet.",
      measured: "14.1 to 16.5 ms",
    },
    counts: "Slowest 1 in 100, last step of a sign-in",
    habit: "Measure first, then choose.",
    test: "scripts/load/signin-load.js",
    notes: "docs/scale/README.md",
  },
  {
    name: "Crowded",
    broken: {
      number: "10 seconds",
      line: "Sixteen people sign in every second. They all wait in one line, and it only gets longer.",
      measured: "9,972.8 to 9,995.3 ms",
    },
    fixed: {
      number: "0.6 seconds",
      line: "The app takes in what it can handle. The rest, 29 in 100, hear “try again soon” at once. It is built, and off until I need it.",
      measured: "584.8 to 639.3 ms",
    },
    counts: "Slowest 1 in 100, at 16 sign-ins a second",
    habit: "Say no early, so most people get a yes.",
    test: "test/admission.check.js",
    notes: "docs/scale/README.md",
  },
  {
    name: "Broken",
    broken: {
      number: "5 seconds",
      line: "A shared store the app can use goes down. People wait, then get an error.",
      measured: "5,007 to 5,014 ms",
    },
    fixed: {
      number: "0.015 seconds",
      line: "It stops waiting and says so clearly. Nobody is let in by mistake. It is built, and off until I need that store.",
      measured: "4.5 to 14.9 ms",
    },
    counts: "Time to an answer while the store is down",
    habit: "When unsure, fail safely.",
    test: "test/redis-stores.check.js",
    notes: "docs/scale/README.md",
  },
  {
    name: "Doubled",
    broken: {
      number: "20 of 20 got in twice",
      line: "Send one sign-in twice at the same moment, and both copies got in.",
      measured: "20 / 20 double successes",
    },
    fixed: {
      number: "0 of 20 got in twice",
      line: "The database now hands out each sign-in once. I guessed this bug, then wrote the test that proved it.",
      measured: "0 / 20 double successes",
    },
    counts: "Twenty tries, before and after",
    habit: "Do not trust a guess. Test it.",
    test: "test/passkeys.attacks.check.js",
    notes: "docs/passkeys/decisions-log.md",
  },
  {
    name: "Guessed",
    broken: {
      number: "80 tries",
      line: "Run four copies of the app, and each one counts wrong tries by itself. An attacker gets four times as many.",
      measured: "75 to 80 attempts",
    },
    fixed: {
      number: "20 tries",
      line: "All four share one count. It is built, and off for now because I run one copy.",
      measured: "20 in every run",
    },
    counts: "Tries before an address is stopped",
    habit: "Keep each fact in one place.",
    test: "test/redis-stores.check.js",
    notes: "docs/scale/README.md",
  },
];

/* The same five, for Aris's notes. */
export const engineeringAsKnowledge = () =>
  PROBLEMS.map(
    ({ name, broken, fixed, counts }) =>
      `- ${name}. Before: ${broken.number}. ${broken.line} After: ${fixed.number}. ${fixed.line} (What the number counts: ${counts}.)`,
  ).join("\n");
