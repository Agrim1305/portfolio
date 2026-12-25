"use client";

import Image from "next/image";
import { useState } from "react";
import { Choices } from "@/components/demo-parts";
import { DEMOS } from "@/components/skill-demos";
import { Out } from "@/components/story";
import { sections } from "@/lib/sections";
import { SKILLS, type Skill } from "@/lib/skills";
import { turn, useView } from "@/lib/step-scroll";

/* Enough colour to read a short sample by: comments, strings, keywords. */
const PIECES =
  /(\/\/.*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(async|await|catch|const|continue|export|for|function|if|new|of|return|try|typeof)\b/g;
function coloured(line: string) {
  const out: React.ReactNode[] = [];
  let last = 0;
  for (const m of line.matchAll(PIECES)) {
    out.push(line.slice(last, m.index), <i key={m.index} data-kind={m[1] ? "comment" : m[2] ? "text" : "word"}>{m[0]}</i>);
    last = m.index + m[0].length;
  }
  return [...out, line.slice(last)];
}

/* On a short phone a demo's answer starts below the card's edge, so pressing
   one of its buttons brings the answer up. */
function showAnswer(e: React.MouseEvent<HTMLElement>) {
  if (!(e.target as Element).closest("button")) return;
  const behavior = "step" in document.documentElement.dataset ? "smooth" : "auto";
  e.currentTarget.lastElementChild?.scrollIntoView({ block: "nearest", behavior });
}

function Card({ skill, demo: Demo }: { skill: Skill; demo: () => React.ReactNode }) {
  const [tab, setTab] = useState(0);
  const { file, url, line, sample, note } = skill.code;
  return (
    <div role="group" aria-label={skill.name} className="skill-panel">
      <div className="skill-card" style={{ "--colour": skill.colour } as React.CSSProperties}>
        <div className="skill-top">
          <Choices label={skill.name} names={["Try it", "Code"]} chosen={tab} onChoose={setTab} className="skill-tabs" />
          {tab === 1 && (
            <>
              <b>{file}</b>
              <Out href={url}>See it on GitHub</Out>
            </>
          )}
        </div>
        {/* Both stay in place, so the card keeps its size and a demo its state. */}
        <div className="skill-try" data-off={tab === 1 || undefined} onClick={showAnswer}>
          <Demo />
        </div>
        <div className="skill-code" data-off={tab === 0 || undefined}>
          <pre tabIndex={0} role="region" aria-label={`Code from ${file}`} style={{ counterReset: `line ${line - 1}` }}>
            <code>
              {sample.split("\n").map((text, i) => (
                <span key={i}>{coloured(text)}</span>
              ))}
            </code>
          </pre>
          <p>{note}</p>
        </div>
      </div>
    </div>
  );
}

/* Turns to a line's card, or scrolls to it where the page doesn't step. */
function show(i: number, button: HTMLElement) {
  if ("step" in document.documentElement.dataset) turn(i);
  else button.closest("section")!.querySelectorAll(".skill-panel")[i].scrollIntoView({ block: "center" });
}

/* Five lines, each with something to try. Where the page steps, the cards
   are panels, one a gesture, and only the line on screen is told in full. */
export function Skills() {
  const { id, panel } = useView();
  // Kept while the next section is on its way, so nothing jumps back.
  const [at, setAt] = useState(0);
  if (id === "skills" && panel !== at) setAt(panel);
  const { background, ink } = sections.find((s) => s.id === "skills")!;
  return (
    <section id="skills" aria-labelledby="skills-title" className="page" style={{ background, color: ink }}>
      <div className="skills-in">
        <h2 id="skills-title">What I can do</h2>
        <ul className="skills-lines">
          {SKILLS.map(({ name, text, proof, tools }, i) => (
            <li key={name} data-on={i === at || undefined}>
              <h3>
                <button type="button" aria-current={i === at ? "step" : undefined} onClick={(e) => show(i, e.currentTarget)}>
                  {name}
                </button>
              </h3>
              <div>
                <div>
                  <p>{text}</p>
                  <p className="skills-proof">{proof}</p>
                  <ul aria-label="Tools">
                    {tools.map(({ logo, name }) => (
                      <li key={logo}>
                        <Image src={`/images/logos/${logo}.svg`} alt="" width={19} height={19} unoptimized />
                        {name}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <div className="skills-cards" data-panels>
          {SKILLS.map((skill, i) => (
            <Card key={skill.name} skill={skill} demo={DEMOS[i]} />
          ))}
        </div>
      </div>
    </section>
  );
}
