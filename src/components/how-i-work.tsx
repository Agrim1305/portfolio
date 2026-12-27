"use client";

import { Fragment } from "react";
import { HeroCells } from "@/components/frame/hero-cells";
import { Out } from "@/components/story";
import { METAPLAY } from "@/lib/engineering";
import { sections } from "@/lib/sections";
import { turn, useView } from "@/lib/step-scroll";

const REPO = "https://github.com/Agrim1305/Metaplay";
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/* Twenty tries, the ones where one passkey signed in twice picked out. */
function Tries({ bad, guess }: { bad: number; guess?: number }) {
  return (
    <>
      <div className="how-tries" role="img" aria-label={`${bad} of 20 tries signed in twice`}>
        {range(20).map((i) => (
          <i key={i} data-bad={i < bad || undefined} data-guess={i + 1 === guess || undefined} style={{ "--i": i } as React.CSSProperties} />
        ))}
      </div>
      <p className="how-count">
        <b>{bad} of 20</b> signed in twice
      </p>
    </>
  );
}

/* What two requests did, moment by moment. */
const RACE = [
  ["Reads the code", "Reads the code"],
  ["Checks it: fine", "Checks it: fine"],
  ["Crosses it off", "Crosses it off"],
  ["Signed in", "Signed in too"],
];
const DIFF: [kind: "-" | "+", line: string][] = [
  ["-", "const saved = req.session[key];"],
  ["-", "delete req.session[key];"],
  ["+", "DELETE FROM Passkey_Challenges"],
  ["+", " WHERE Challenge = $1 AND Purpose = $2"],
  ["+", ' RETURNING Expires_At > NOW() AS "fresh"'],
];

/* One real bug in MetaPlay's sign-in, told as an engineer would file it: each
   step says what I do, in plain words, beside the evidence that I did it. All
   of it is in the file its step links to. */
const STEPS = [
  {
    name: "Guess",
    says: "I write my guess down before I test it.",
    text: "Could one sign-in code be used twice, if two requests arrive at the same moment? I thought so: at least 15 times in 20.",
    link: "Read the note",
    href: `${METAPLAY}docs/passkeys/decisions-log.md`,
    file: "docs/passkeys/decisions-log.md",
    evidence: (
      <dl className="how-note">
        <dt>Question</dt>
        <dd>Two requests, one sign-in code, the same moment. Can both succeed?</dd>
        <dt>My guess, saved first</dt>
        <dd>
          <b>Yes. At least 15 of 20.</b>
        </dd>
        <dt>Why</dt>
        <dd>Each request reads the code before the other one has crossed it off.</dd>
      </dl>
    ),
  },
  {
    name: "Break",
    says: "Then I try to break it.",
    text: "Twenty tries, two sign-ins fired together each time. It was worse than I guessed: it failed every time.",
    link: "See the test",
    href: `${METAPLAY}test/passkeys.attacks.check.js`,
    file: "test/passkeys.attacks.check.js",
    evidence: <Tries bad={20} guess={15} />,
  },
  {
    name: "Explain",
    says: "I find out why it happened.",
    text: "Reading the code and crossing it off were two separate moves. In between, there was room for someone else.",
    link: "Read how I found it",
    href: `${METAPLAY}docs/passkeys/decisions-log.md`,
    file: "Two requests, a moment apart",
    evidence: (
      <div className="how-race">
        <b>Request A</b>
        <b>Request B</b>
        {RACE.map((row, i) => (
          <Fragment key={i}>
            {row.map((move, side) => (
              <span key={side} data-bad={(i === 3 && side === 1) || undefined} style={{ "--i": i * 2 + side } as React.CSSProperties}>
                {move}
              </span>
            ))}
          </Fragment>
        ))}
      </div>
    ),
  },
  {
    name: "Fix",
    says: "Then I fix the cause.",
    text: "Now the database reads the code and removes it in one move. However close the two requests are, only one can win.",
    link: "See the change",
    href: `${REPO}/commit/8015b6d48a90a3f14c895017fa8ddb205b1900cc`,
    file: "routes/passkeys.js",
    evidence: (
      <pre className="how-diff" tabIndex={0} aria-label="The change, shortened">
        {DIFF.map(([kind, line], i) => (
          <span key={i} data-kind={kind} style={{ "--i": i } as React.CSSProperties}>
            {kind} {line}
            {"\n"}
          </span>
        ))}
      </pre>
    ),
  },
  {
    name: "Keep",
    says: "I make sure it stays fixed.",
    text: "The same test, run three times, found none. A machine now runs it on every change I make.",
    link: "See the runs",
    href: `${REPO}/actions`,
    file: "The same test, after the fix",
    evidence: <Tries bad={0} />,
  },
];
export const HOW_STEPS = STEPS.length;

export function HowIWork() {
  const { id, panel } = useView();
  const { background, ink } = sections.find((s) => s.id === "how")!;
  const at = id === "how" ? panel : undefined;
  return (
    <section id="how" aria-labelledby="how-title" className="page" style={{ background, color: ink }}>
      <HeroCells calm />
      <div className="page-scroll">
        <div className="how-head">
          <h2 id="how-title">How I work</h2>
          <p>One real bug in my own sign-in code, from the first guess to the fix.</p>
        </div>
        <ol className="how-steps" data-panels>
          {STEPS.map((s, i) => (
            <li key={s.name}>
              <div className="how-words">
                <p className="how-name">
                  {i + 1}. {s.name}
                </p>
                <h3>{s.says}</h3>
                <p>{s.text}</p>
                <Out href={s.href} className="pill">
                  {s.link}
                </Out>
              </div>
              <figure className="how-proof">
                <figcaption>{s.file}</figcaption>
                <div>{s.evidence}</div>
              </figure>
            </li>
          ))}
        </ol>
        <div className="how-rail" role="group" aria-label="Steps">
          {STEPS.map((s, i) => (
            <button key={s.name} type="button" aria-current={i === at ? "step" : undefined} data-done={(at !== undefined && i < at) || undefined} onClick={() => turn("how", i)}>
              {s.name}
            </button>
          ))}
        </div>
        <p className="how-end">I work with AI-assisted tools, and I review and test every change myself.</p>
      </div>
    </section>
  );
}
