"use client";

import Image from "next/image";
import { useState } from "react";
import { HeroCells } from "@/components/frame/hero-cells";
import { DEMOS } from "@/components/skill-demos";
import { sections } from "@/lib/sections";
import { SKILLS, type Skill } from "@/lib/skills";
import { turn, useView } from "@/lib/step-scroll";

function Card({ skill, demo: Demo }: { skill: Skill; demo: () => React.ReactNode }) {
  return (
    <div role="group" aria-label={skill.card} className="skill-panel">
      <div className="skill-card">
        <div className="skill-top">
          <b>{skill.card}</b>
        </div>
        <div className="skill-try">
          <Demo />
        </div>
      </div>
    </div>
  );
}

/* Turns to a line's card, or scrolls to it where the page doesn't step. */
function show(i: number, button: HTMLElement) {
  if ("step" in document.documentElement.dataset) turn("skills", i);
  else button.closest("section")!.querySelectorAll(".skill-panel")[i].scrollIntoView({ block: "center" });
}

/* Five lines, each with something to try. Where the page steps, the cards
   are a row the scroll turns, and only the line on screen is told in full. */
export function Skills() {
  const { id, panel } = useView();
  // Kept while the next section is on its way, so nothing jumps back.
  const [at, setAt] = useState(0);
  if (id === "skills" && panel !== at) setAt(panel);
  const { background, ink } = sections.find((s) => s.id === "skills")!;
  return (
    <section id="skills" aria-labelledby="skills-title" className="page" style={{ background, color: ink }}>
      <HeroCells calm />
      <div className="skills-in">
        <h2 id="skills-title">What I can do</h2>
        <ul className="skills-lines">
          {SKILLS.map(({ field, name, text, proof, tools }, i) => (
            <li key={name} data-on={i === at || undefined}>
              <h3>
                <button type="button" aria-current={i === at ? "step" : undefined} onClick={(e) => show(i, e.currentTarget)}>
                  {name}
                </button>
              </h3>
              <div>
                <div>
                  <p className="skills-field">{field}</p>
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
