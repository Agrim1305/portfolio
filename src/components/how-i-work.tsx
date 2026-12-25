"use client";

import { useState } from "react";
import { Out } from "@/components/story";
import { METAPLAY } from "@/lib/engineering";
import { bringUp } from "@/lib/step-scroll";

const REPO = "https://github.com/Agrim1305/Metaplay";

/* One real feature, MetaPlay's passkey sign-in, from idea to live. Every line
   is in the file or page its step links to. */
const STEPS: { name: string; line: string; evidence: React.ReactNode; link: string; href: string }[] = [
  {
    name: "Plan",
    line: "I write down what could go wrong before I write code.",
    evidence: (
      <>
        <blockquote>&ldquo;I expect both requests to return 200 in at least 15 of 20 trials.&rdquo;</blockquote>
        <p>My prediction, saved before I ran the test. The real answer was 20 of 20.</p>
      </>
    ),
    link: "Read my notes",
    href: `${METAPLAY}docs/passkeys/decisions-log.md`,
  },
  {
    name: "Design",
    line: "I compare the options and write down why I chose one.",
    evidence: (
      <Pairs
        pairs={[
          ["Code by text message", "A fake site can steal it"],
          ["Code from an app", "A fake site can steal it"],
          ["Passkey", "Does not work on a fake site"],
        ]}
        chosen={2}
      />
    ),
    link: "Read the design",
    href: `${METAPLAY}docs/passkeys/README.md`,
  },
  {
    name: "Build",
    line: "I work on small branches, with one job in each.",
    evidence: (
      <>
        <Pairs
          pairs={[
            ["Passkey sign-in", "#6"],
            ["Checks for each sign-in", "#7"],
            ["Safer logs and database link", "#10"],
          ]}
        />
        <p>12 pull requests merged so far. The main copy stays working.</p>
      </>
    ),
    link: "See them all",
    href: `${REPO}/pulls?q=is%3Apr+is%3Amerged`,
  },
  {
    name: "Test",
    line: "I try to break it before anyone else can.",
    evidence: (
      <dl className="work-numbers">
        <div>
          <dt>attacks got in</dt>
          <dd>0 of 1,200</dd>
        </div>
        <div>
          <dt>double sign-ins, out of 20, after I fixed what the test found</dt>
          <dd>20 to 0</dd>
        </div>
      </dl>
    ),
    link: "See the attacks",
    href: `${METAPLAY}test/passkeys.attacks.check.js`,
  },
  {
    name: "Ship",
    line: "A machine runs every check on each change, so I cannot forget one.",
    evidence: (
      <Pairs
        pairs={[
          ["Server tests, on a real database", "Every change"],
          ["The same tests, with shared storage", "Every change"],
          ["A real browser signs in", "Every change"],
        ]}
      />
    ),
    link: "See the runs",
    href: `${REPO}/actions`,
  },
  {
    name: "Look after it",
    line: "I keep it running, and I write down what I learn.",
    evidence: (
      <Pairs
        pairs={[
          ["Checked from outside", "Every 5 minutes"],
          ["Moved hosting", "Twice"],
          ["First live", "June 2026"],
        ]}
      />
    ),
    link: "Read what I learned",
    href: `${METAPLAY}docs/migration-postmortem.md`,
  },
];

function Pairs({ pairs, chosen }: { pairs: [string, string][]; chosen?: number }) {
  return (
    <dl className="work-pairs">
      {pairs.map(([what, value], i) => (
        <div key={what} data-chosen={i === chosen || undefined}>
          <dt>{what}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function HowIWork() {
  const [at, setAt] = useState(0);
  const step = STEPS[at];
  return (
    <div className="work" data-visual>
      <div className="work-head">
        <h3>How I work</h3>
        <p>One real feature, from idea to live: signing in to MetaPlay without a password.</p>
      </div>
      <div role="group" aria-label="Steps" className="work-steps">
        {STEPS.map(({ name }, i) => (
          <button
            key={name}
            type="button"
            aria-pressed={i === at}
            data-done={i < at || undefined}
            onClick={(e) => {
              setAt(i);
              const row = e.currentTarget.parentElement!;
              bringUp(row.nextElementSibling, row);
              // On a phone the steps are a row wider than the screen. Only a
              // tap glides: focus from the keyboard scrolls the row too, and
              // would leave a glide half-way.
              row.scrollTo({
                left: e.currentTarget.offsetLeft - (row.clientWidth - e.currentTarget.offsetWidth) / 2,
                behavior: e.detail && "step" in document.documentElement.dataset ? "smooth" : "auto",
              });
            }}
          >
            <span aria-hidden>{i + 1}</span>
            {name}
          </button>
        ))}
      </div>
      <div className="work-step" role="status">
        <div>
          <h4>{step.name}</h4>
          <p>{step.line}</p>
          <Out href={step.href}>{step.link}</Out>
        </div>
        <div>{step.evidence}</div>
      </div>
      <p className="work-end">
        When something breaks, I find the cause, fix it, write it down, and add a test so <mark>it stays fixed</mark>. I
        work with AI-assisted tools, and I review and test every change myself.
      </p>
    </div>
  );
}
