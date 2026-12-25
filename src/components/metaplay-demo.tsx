"use client";

import { ArrowUpRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppScreens, Choices, ScreenShot } from "@/components/demo-parts";
import { PACE } from "@/lib/pace";
import { CHECKS, createSignIn, REFUSALS, toHex, type Attack, type Signed, type Verdict } from "@/lib/passkey";

const REPO = "https://github.com/Agrim1305/Metaplay/blob/facbed5d4c5d74362922a1b918b64ac897d11a39";

const SCREENS = [
  {
    name: "Your shelf",
    caption: "Every game you are playing, want to play, or have finished.",
    picture: (
      <ScreenShot src="/images/demos/metaplay-home" alt="MetaPlay home page with five games on the Playing shelf" />
    ),
  },
  {
    name: "Discover",
    caption: "Search a live list of more than 500,000 games.",
    picture: (
      <ScreenShot
        src="/images/demos/metaplay-discover"
        alt="MetaPlay Discover page with search, filters and game covers"
      />
    ),
  },
  {
    name: "Profile",
    caption: "Your level, badges and scores, worked out from what you play.",
    picture: <ScreenShot src="/images/demos/metaplay-profile" alt="A MetaPlay profile at level 3 with badges" />,
  },
  {
    name: "Sign in",
    caption: "A password, Google, or a passkey. The passkey is the part I attacked.",
    picture: <ScreenShot src="/images/demos/metaplay-login" alt="The MetaPlay sign-in page with a passkey button" />,
  },
];

const ATTACKS: [string, Attack][] = [
  ["Sign in normally", "none"],
  ["Replay it", "replay"],
  ["Fake website", "fake-site"],
  ["Change one number", "changed"],
  ["Copied key", "copied-key"],
  ["No one there", "no-person"],
];

function AttackIt() {
  const [server, setServer] = useState<Awaited<ReturnType<typeof createSignIn>>>();
  const [attack, setAttack] = useState<number | null>(0);
  const [signed, setSigned] = useState<Signed>();
  const [text, setText] = useState("");
  // One try's answer, and how many of its checks have been shown so far. A
  // failed check counts one more: the moment held on it.
  const [verdict, setVerdict] = useState<Verdict>();
  const [shown, setShown] = useState(0);
  const [broken, setBroken] = useState(false);
  const latest = useRef(0);

  const answer = useCallback((v: Verdict) => {
    setVerdict(v);
    setShown(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? Infinity : 0);
  }, []);

  const attempt = useCallback(
    async (to: NonNullable<typeof server>, i: number) => {
      const me = ++latest.current;
      setAttack(i);
      const next = await to.sign(ATTACKS[i][1]);
      const v = await to.check(next.text, next.signature);
      if (me !== latest.current) return;
      setSigned(next);
      setText(next.text);
      answer(v);
    },
    [answer],
  );

  // Opens on a normal sign-in, already checked.
  useEffect(() => {
    let gone = false;
    createSignIn()
      .then((s) => {
        if (gone) return;
        setServer(s);
        return attempt(s, 0);
      })
      .catch(() => !gone && setBroken(true));
    return () => {
      gone = true;
    };
  }, [attempt]);

  const steps = verdict ? (verdict.refusedBy ?? CHECKS.length - 1) + 1 : 0;
  const failed = verdict !== undefined && shown === steps && verdict.refusedBy !== null;
  const done = verdict !== undefined && shown >= steps && !failed;
  // The check on show, held on the one that failed.
  const now = Math.min(shown, Math.max(0, steps - 1));
  useEffect(() => {
    if (!verdict || done) return;
    const next = window.setTimeout(() => setShown(shown + 1), failed ? PACE.attack.failed : PACE.attack.check);
    return () => clearTimeout(next);
  }, [verdict, shown, done, failed]);

  // A browser with no WebCrypto: the project's screenshot stands in (demo.tsx).
  if (broken) throw new Error("This browser cannot sign the message");

  const inside = verdict?.refusedBy === null;
  return (
    <>
      <Choices
        label="Ways to sign in"
        names={ATTACKS.map(([name]) => name)}
        chosen={attack}
        onChoose={(i) => server && attempt(server, i).catch(() => setBroken(true))}
        className="demo-choices"
      />
      <div className="attack">
        <div className="attack-message">
          <label htmlFor="attack-text">The signed message. Change anything you like.</label>
          <textarea
            id="attack-text"
            value={text}
            maxLength={600}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            onChange={(e) => {
              latest.current++;
              setText(e.target.value);
              setAttack(null);
              setVerdict(undefined);
            }}
          />
          <p>
            Signature <code>{signed && toHex(signed.signature).slice(0, 26)}</code>
          </p>
          <button
            type="button"
            className="pill"
            onClick={async () => {
              if (!server || !signed) return;
              const me = ++latest.current;
              const v = await server.check(text, signed.signature);
              if (me === latest.current) answer(v);
            }}
          >
            Try to sign in
          </button>
        </div>
        <output className="attack-answer" data-in={done ? inside : undefined}>
          {done ? (
            <>
              <b>{inside ? "You are in" : "Blocked"}</b>{" "}
              <span>
                {inside
                  ? 'All five checks passed. Press "Try to sign in" again and see what happens.'
                  : verdict.readable
                    ? REFUSALS[verdict.refusedBy!]
                    : "The server cannot read this message any more."}
              </span>
            </>
          ) : verdict || attack !== null ? (
            <span aria-hidden>
              Checking {now + 1} of {CHECKS.length}
              <br />
              {CHECKS[now]}
            </span>
          ) : (
            <span>You changed the message. Now try to sign in.</span>
          )}
        </output>
        <ol className="attack-checks">
          {CHECKS.map((check, i) => {
            const passed = verdict && i < Math.min(shown, steps) ? verdict.passed[i] : undefined;
            return (
              <li key={check} data-passed={passed} data-now={(verdict && i === shown && !done && !failed) || undefined}>
                <i aria-hidden />
                {check}
                {passed !== undefined && <span className="sr-only">{passed ? ": passed" : ": failed"}</span>}
              </li>
            );
          })}
        </ol>
      </div>
      <p className="demo-note">
        Real signatures, made and checked in your browser. Nothing here is scripted, so edit the message and see.
      </p>
    </>
  );
}

/* Three runs of 40 each, added up from docs/passkeys/results.md. */
const KINDS = [
  "Replaying an old sign-in",
  "Using an expired request",
  "Using the same request twice",
  "Signing on a fake website",
  "A key made for another site",
  "Changing the signed message",
  "A copied hardware key",
  "Touching someone else's keys",
  "Sneaking in a new key",
  "No person present",
];

function Proof() {
  return (
    <>
      <p className="proof-total">
        <b>0 of 1,200</b>{" "}
        <span>attacks got in. I ran them against the real server on my own machine, 120 of each kind.</span>
      </p>
      <ul className="proof-kinds">
        {KINDS.map((kind) => (
          <li key={kind}>
            {kind} <b>0 of 120</b>
          </li>
        ))}
      </ul>
      <div className="proof-links">
        {[
          ["Read the attack code", "test/passkeys.attacks.check.js"],
          ["See the raw results", "docs/passkeys/results.md"],
        ].map(([name, file]) => (
          <a key={file} href={`${REPO}/${file}`} target="_blank" rel="noopener noreferrer" className="pill">
            {name}
            <ArrowUpRight aria-hidden />
          </a>
        ))}
      </div>
      <p className="demo-note">
        It only covers the attacks I wrote. They also found a real hole, which I fixed. That story is under &quot;How I
        engineer&quot;.
      </p>
    </>
  );
}

export default function MetaplayDemo({ address }: { address: string }) {
  const [tab, setTab] = useState(0);
  return (
    <div className="demo">
      <Choices
        label="MetaPlay"
        names={["The app", "Attack it", "See the proof"]}
        chosen={tab}
        onChoose={setTab}
        className="demo-tabs"
      />
      {tab === 0 && <AppScreens address={address} screens={SCREENS} note="The real app, with a sample account." />}
      {tab === 1 && <AttackIt />}
      {tab === 2 && <Proof />}
    </div>
  );
}
