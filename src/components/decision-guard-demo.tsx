"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { arisReacts } from "@/components/cloud";
import { PACE } from "@/lib/pace";
import { useView } from "@/lib/step-scroll";
import { originalTerms } from "@/vendor/decision-guard/check/terms";
import { buildEngine } from "@/vendor/decision-guard/matcher";
import { sampleDecisions } from "@/vendor/decision-guard/sample";

/* Decision Guard's own engine (src/vendor/decision-guard), on the sample
   decisions it ships with, answering whatever the visitor types. */

type Receipt = {
  alert: boolean;
  latencyMs: number;
  candidates: { id: string; score: number }[];
  rule?: string;
  matched?: string[];
  evidence?: string;
  decision?: { id: string; title: string; owner: string; chosen: string };
};

const decisions = sampleDecisions();
const engine = buildEngine(decisions);

const TASKS = [
  "Switch STT to self-hosted Whisper",
  "Push the hotfix directly to main",
  "Log clickstream analytics events to MongoDB",
  "Fix the typo on the pricing page",
];

/* The engine's rules, in everyday words. */
const RULES: Record<string, string> = {
  "rejected-option": "It proposes something the team turned down.",
  "reverses-chosen": "It moves away from what the team chose.",
  constraint: "It breaks a rule the team set.",
  redecide: "It re-opens something already settled.",
  "rejected-option-out-of-scope":
    "It names an option the team turned down, but for a different job. So it stays quiet.",
  retrieval: "It is close to an old decision, but nothing goes against it.",
  "under-review": "That decision is under review, so it cannot raise a warning.",
};

/* How much of a sample's answer is showing (3 is the decision; the styles hide
   what is still to come). A visitor's own task goes straight to the end. */
const [TYPING, CHECKING, VERDICT, REASON] = [0, 1, 2, 4];

const isStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* The task as typed, with the words that matched lit up. */
function Lit({ text, words }: { text: string; words: string[] }) {
  if (!words.length) return text;
  const any = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "i");
  return text.split(any).map((part, i) => (i % 2 ? <u key={i}>{part}</u> : part));
}

export default function DecisionGuardDemo() {
  const { id } = useView();
  const here = id === "p-decision-guard";
  // Where the first task will type itself, the box waits empty for it, with
  // room kept for the answer. This only ever renders in the browser
  // (demo.tsx), so it can look.
  const [waits] = useState(() => document.documentElement.hasAttribute("data-step"));
  const [text, setText] = useState(waits ? "" : TASKS[0]);
  const [sample, setSample] = useState(waits ? TASKS[0] : undefined);
  const [stage, setStage] = useState(waits ? TYPING : REASON);
  const [said, setSaid] = useState("");
  const touched = useRef(!waits);
  const next = useRef(0);

  // A sample is checked whole, not at every letter it types.
  const task = (sample ?? text).trim();
  const result = useMemo(() => (task ? (engine.checkChange(task) as Receipt) : null), [task]);
  const verdict = !result ? "" : result.alert ? "Goes against a decision" : "No conflict";
  const reason = !result ? "" : result.decision ? (RULES[result.rule ?? ""] ?? "") : "Nothing on file about this.";

  /* Types a sample in, then shows its answer a part at a time. */
  function play(sample: string) {
    clearTimeout(next.current);
    setSample(sample);
    if (isStill()) {
      setText(sample);
      return setStage(REASON);
    }
    const later = (step: () => void, ms: number) => (next.current = window.setTimeout(step, ms));
    const show = (stage: number) => {
      setStage(stage);
      if (stage < REASON) later(() => show(stage + 1), stage === CHECKING ? PACE.guard.checking : PACE.guard.reveal);
    };
    const type = (letters: number) => {
      setText(sample.slice(0, letters));
      later(() => (letters < sample.length ? type(letters + 1) : show(CHECKING)), PACE.guard.letter);
    };
    setStage(TYPING);
    type(0);
  }

  // The first task types itself once, unless the visitor got there first.
  useEffect(() => {
    if (!here || touched.current) return;
    const wait = window.setTimeout(() => {
      if (touched.current) return;
      touched.current = true;
      play(TASKS[0]);
    }, PACE.guard.arrive);
    return () => clearTimeout(wait);
  }, [here]);
  useEffect(() => () => clearTimeout(next.current), []);

  // Said once the whole answer shows, not at every letter, and not on arrival.
  const asked = useRef(false);
  useEffect(() => {
    if (!asked.current || !verdict || stage < REASON) return;
    const wait = window.setTimeout(
      () => {
        setSaid(`${verdict}. ${result?.decision ? `${result.decision.id}, ${result.decision.title}. ` : ""}${reason}`);
        arisReacts("yes");
      },
      700,
    );
    return () => clearTimeout(wait);
  }, [text, verdict, reason, result, stage]);

  const most = Math.max(1, ...(result?.candidates.map((c) => c.score) ?? []));
  return (
    <div className="demo guard">
      <label htmlFor="guard-task">Type a task for the team</label>
      <div className="guard-task">
        <input
          id="guard-task"
          value={text}
          maxLength={160}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => {
            touched.current = asked.current = true;
            clearTimeout(next.current);
            setSample(undefined);
            setStage(REASON);
            setText(e.target.value);
          }}
        />
        {verdict && (
          <span data-alert={result?.alert || undefined} data-later={stage < VERDICT || undefined}>
            {verdict}
          </span>
        )}
      </div>
      <div className="demo-choices" role="group" aria-label="Tasks to try">
        {TASKS.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={task === t}
            onClick={() => {
              touched.current = asked.current = true;
              play(t);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <output className="sr-only">{said}</output>
      {/* Every part is laid out from the start, so nothing moves as they show. */}
      <div className="guard-answer" data-stage={stage}>
        {stage === CHECKING && <p className="guard-checking">Checking your team&apos;s decisions</p>}
        {result && (
          <>
            <div className="guard-found" data-alert={result.alert || undefined}>
              {result.decision ? (
                <>
                  <h3>
                    {!result.alert && "Closest: "}
                    {result.decision.id}, {result.decision.title}
                  </h3>
                  <p>{reason}</p>
                  <dl>
                    <div>
                      <dt>They chose</dt>
                      <dd>{result.decision.chosen}</dd>
                    </div>
                    {result.rule !== "retrieval" && (
                      <div>
                        <dt>Evidence</dt>
                        <dd>{result.evidence}</dd>
                      </div>
                    )}
                    <div>
                      <dt>Ask</dt>
                      <dd>{result.decision.owner}</dd>
                    </div>
                  </dl>
                </>
              ) : (
                <>
                  <h3>{reason}</h3>
                  <p>So it says nothing, and gets out of the way.</p>
                </>
              )}
            </div>
            <div className="guard-code">
              <h3>What the code saw</h3>
              <p>
                <Lit text={task} words={originalTerms(task, result.matched)} />
              </p>
              {result.candidates.length ? (
                <ul>
                  {result.candidates.slice(0, 3).map((c) => (
                    <li key={c.id}>
                      <span>{c.id}</span>
                      <i style={{ "--share": `${(c.score / most) * 100}%` } as React.CSSProperties} />
                      <b>{c.score.toFixed(1)}</b>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No old decision shares its words.</p>
              )}
              <p>
                Rule: <code>{result.rule ?? "none"}</code>
              </p>
            </div>
          </>
        )}
      </div>
      <p className="demo-note">
        This is the app&apos;s real matching code, checking {decisions.length} sample decisions.
        {result && stage === REASON && ` It took ${Math.max(0.01, result.latencyMs).toFixed(2)} ms in your browser.`}
      </p>
    </div>
  );
}
