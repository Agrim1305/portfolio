"use client";

import { useEffect, useState } from "react";
import { ArrowRight, X } from "lucide-react";
import { openAsk } from "@/components/ask-agrim";
import { Choices } from "@/components/demo-parts";
import { Sheet } from "@/components/sheet";
import { marked, Out } from "@/components/story";
import { AI, PRINCIPLES, SECURITY, type Principle, type Risk } from "@/lib/checks";
import { PACE } from "@/lib/pace";
import { getProject } from "@/lib/projects";

const TRIES = 20;

/* One sign-in, sent twice at once. Before the fix each copy looks for the code,
   waits, then uses it, so both find it. After, finding it and using it are one
   step. Returns how many got in. */
async function sendTwice(fixed: boolean) {
  const codes = new Set(["code"]);
  const signIn = async () => {
    if (fixed) return codes.delete("code");
    const found = codes.has("code");
    await Promise.resolve();
    codes.delete("code");
    return found;
  };
  return (await Promise.all([signIn(), signIn()])).filter(Boolean).length;
}

function Race() {
  const [fixed, setFixed] = useState(false);
  const [entered, setEntered] = useState<number[]>([]);

  useEffect(() => {
    // A new choice cancels the run it interrupts.
    let live = true;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    (async () => {
      const results: number[] = [];
      for (let i = 0; i < TRIES && live; i++) {
        results.push(await sendTwice(fixed));
        if (!still) await new Promise((r) => setTimeout(r, PACE.race));
        if (live && (!still || i === TRIES - 1)) setEntered([...results]);
      }
    })();
    return () => {
      live = false;
    };
  }, [fixed]);

  const twice = entered.filter((n) => n > 1).length;
  return (
    <div className="check-demo">
      <Choices
        label="Which version"
        names={["Before my fix", "After my fix"]}
        chosen={Number(fixed)}
        onChoose={(i) => {
          if (Boolean(i) === fixed) return;
          setEntered([]);
          setFixed(Boolean(i));
        }}
        className="check-buttons"
      />
      <div className="check-race" aria-hidden>
        {Array.from({ length: TRIES }, (_, i) => (
          <span key={i} data-in={entered[i]}>
            <i />
            <i />
          </span>
        ))}
      </div>
      <p role="status">
        {entered.length < TRIES ? (
          "Sending two copies at once, 20 times"
        ) : (
          <>
            <b>{twice} of 20 got in twice.</b> {fixed ? "One sign-in now opens one session." : "One sign-in opened two sessions."}
          </>
        )}
      </p>
      <small>The same idea, running in your browser. My real server gave the same result.</small>
    </div>
  );
}

function Review() {
  const [answer, setAnswer] = useState<number | null>(null);
  return (
    <div className="check-demo">
      <p>
        <b>Would you let this in?</b> It checks a sign-in code, then deletes it so it works once.
      </p>
      <pre tabIndex={0} role="region" aria-label="The code to review">
        <code>{`const row = await db.find(code);
if (!row) return refuse();
await db.delete(code);
return signIn(row.user);`}</code>
      </pre>
      <Choices
        label="Your answer"
        names={["Yes, it reads well", "No, send it back"]}
        chosen={answer}
        onChoose={setAnswer}
        className="check-buttons"
      />
      <p role="status">
        {answer !== null && (
          <>
            <b>{answer ? "Good catch." : "It would have let two people in."}</b> Two requests can both find the code before
            either one deletes it.
          </>
        )}
      </p>
    </div>
  );
}

/* The rows of one tab: a list with the open row's detail beside it, or under
   it on a phone, where pressing it again closes it. */
function Rows<T extends Principle | Risk>({ rows, detail }: { rows: T[]; detail: (row: T) => React.ReactNode }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <ul className="check-rows" style={{ "--rows": rows.length } as React.CSSProperties}>
      {rows.map((row, i) => (
        <li key={row.name}>
          <button
            type="button"
            aria-expanded={i === open}
            onClick={() => setOpen(i === open && window.matchMedia("(width <= 920px)").matches ? null : i)}
          >
            <em>{i + 1}</em>
            <span>{row.name}</span>
            {"status" in row && <i data-status={row.status}>{row.status}</i>}
          </button>
          {i === open && (
            <div className="check-detail">
              <h3>{row.name}</h3>
              {detail(row)}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function PrincipleDetail({ idea, used, code, url }: Principle) {
  return (
    <>
      <dl>
        <dt>The idea</dt>
        <dd>{idea}</dd>
        <dt>Where I used it</dt>
        <dd>{used}</dd>
      </dl>
      <pre tabIndex={0} role="region" aria-label="The code">
        <code>{code}</code>
      </pre>
      <Out href={url}>See it on GitHub</Out>
    </>
  );
}

function RiskDetail({ risk: { owasp, could, did, proof, demo }, close }: { risk: Risk; close: () => void }) {
  return (
    <>
      {owasp && <p className="check-owasp">OWASP {owasp}</p>}
      <dl>
        <dt>What could happen</dt>
        <dd>{could}</dd>
        <dt>What I did</dt>
        <dd>{did}</dd>
      </dl>
      {demo === "race" && <Race />}
      {demo === "review" && <Review />}
      {typeof demo === "object" && (
        <div className="check-demo check-buttons">
          <button
            type="button"
            onClick={() => {
              close();
              openAsk(demo.ask);
            }}
          >
            {demo.label}
          </button>
        </div>
      )}
      {"url" in proof ? <Out href={proof.url}>{proof.label}</Out> : <small>{proof.note}</small>}
    </>
  );
}

function Data() {
  const { searches, searchesSource } = getProject("adelaide-rising-stars")!.growth!;
  const most = Math.max(...searches.map((s) => s.shown));
  const missed = searches.filter((s) => !s.clicks).reduce((sum, s) => sum + s.shown, 0);
  return (
    <div className="check-data">
      <div>
        <h3>{marked(`Google showed the academy ${missed} times. Nobody clicked.`, "Nobody clicked.")}</h3>
        <p>
          This is Adelaide Rising Stars, my client&apos;s site. These people were searching for tennis coaching in
          Adelaide, and scrolled past. The clicks came from people who already knew the head coach by name.
        </p>
        <h4>Why</h4>
        <p>The site sits around place 18 on average, which is page two. Few people look there.</p>
        <h4>What I would do next</h4>
        <p>Write one clear page for “tennis coaching in Adelaide”, then watch these same four searches for a month.</p>
      </div>
      <figure>
        <figcaption>Four searches, over 28 days</figcaption>
        <p className="check-key">
          <i /> Times shown <i data-clicks /> Clicks
        </p>
        <dl>
          {searches.map(({ term, shown, clicks }) => (
            <div key={term}>
              <dt>{term}</dt>
              {[shown, clicks].map((n, i) => (
                <dd key={i} data-clicks={i === 1 || undefined}>
                  <i style={{ width: `${(n / most) * 84}%` }} />
                  <span className="sr-only">{i ? "Clicks:" : "Times shown:"}</span> {n}
                </dd>
              ))}
            </div>
          ))}
        </dl>
        <small>{searchesSource}</small>
      </figure>
    </div>
  );
}

const TABS = ["Principles", "Security", "AI", "Data"];

/* The longer lists, for people who want to go deep. */
export function ChecksWindow() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState(1);
  const close = () => setOpen(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Security, AI and data
        <ArrowRight aria-hidden />
      </button>
      <Sheet open={open} onClose={close} labelledBy="checks-window-title" className="story-window checks-window">
        <div className="checks-window-in">
          <header>
            <h2 id="checks-window-title">What I check</h2>
            <button type="button" onClick={close} className="pill">
              Close
              <X aria-hidden />
            </button>
          </header>
          <Choices label="Topics" names={TABS} chosen={tab} onChoose={setTab} className="check-tabs" />
          {tab === 0 && (
            <>
              <p>The habits I build with, and one place I used each.</p>
              <Rows key="principles" rows={PRINCIPLES} detail={(row) => <PrincipleDetail {...row} />} />
            </>
          )}
          {tab === 1 && (
            <>
              <p>
                The{" "}
                <a href="https://owasp.org/Top10/2025/" target="_blank" rel="noopener noreferrer">
                  OWASP Top 10 for 2025
                </a>
                : ten risks every web developer should know. Here is where I stand on each one.
              </p>
              <Rows key="security" rows={SECURITY} detail={(risk) => <RiskDetail risk={risk} close={close} />} />
            </>
          )}
          {tab === 2 && (
            <>
              <p>
                Employers now ask how you checked what AI gave you. This is how, with six risks from the{" "}
                <a href="https://genai.owasp.org/llm-top-10/" target="_blank" rel="noopener noreferrer">
                  2025 OWASP list for AI apps
                </a>
                .
              </p>
              <Rows key="ai" rows={AI} detail={(risk) => <RiskDetail risk={risk} close={close} />} />
            </>
          )}
          {tab === 3 && <Data />}
        </div>
      </Sheet>
    </>
  );
}
