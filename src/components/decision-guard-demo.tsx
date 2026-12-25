"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { PACE } from "@/lib/pace";
import { useView } from "@/lib/step-scroll";
import { buildEngine } from "@/vendor/decision-guard/matcher";
import { sampleDecisions } from "@/vendor/decision-guard/sample";

/* Decision Guard's own engine (src/vendor/decision-guard), on the sample
   decisions it ships with, answering whatever the visitor types: one large
   line, and the verdict under it. The rest of what it knows is in the story
   (`telling.demo` in projects.ts). */

type Receipt = { alert: boolean; rule?: string; decision?: { id: string; title: string } };

const engine = buildEngine(sampleDecisions());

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

/* How much of a sample's answer is showing (2 is the verdict, 3 the decision;
   the styles hide what is still to come). A visitor's own task goes straight to
   the end. */
const [TYPING, CHECKING, REASON] = [0, 1, 4];

const isStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
      () => setSaid(`${verdict}. ${result?.decision ? `${result.decision.id}, ${result.decision.title}. ` : ""}${reason}`),
      700,
    );
    return () => clearTimeout(wait);
  }, [text, verdict, reason, result, stage]);

  return (
    <div className="guard">
      <div className="guard-line" data-long={(sample ?? text).length > 56 || undefined}>
        <label htmlFor="guard-task">Type a task for the team</label>
        {/* The hidden copy gives the box its height: the whole task's, so nothing
            moves while a sample types itself. */}
        <div className="guard-task">
          <span aria-hidden>{sample ?? text} </span>
          <textarea
            id="guard-task"
            value={text}
            rows={1}
            maxLength={160}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="done"
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
            onChange={(e) => {
              touched.current = asked.current = true;
              clearTimeout(next.current);
              setSample(undefined);
              setStage(REASON);
              setText(e.target.value.replace(/\s*\n\s*/g, " "));
            }}
          />
        </div>
      </div>
      <output className="sr-only">{said}</output>
      <div className="guard-answer" data-stage={stage}>
        {stage === CHECKING && <p className="guard-checking">Checking your team&apos;s decisions</p>}
        {result && (
          <>
            <p className="guard-verdict" data-alert={result.alert || undefined}>
              {verdict}
            </p>
            <p className="guard-why">
              {result.decision && (
                <b>
                  {!result.alert && "Closest: "}
                  {result.decision.id}, {result.decision.title}.
                </b>
              )}{" "}
              <span>{reason}</span>
            </p>
          </>
        )}
      </div>
      <div className="guard-samples" role="group" aria-label="Tasks to try">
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
    </div>
  );
}
