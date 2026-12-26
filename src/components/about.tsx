import Image from "next/image";
import { IdCard } from "@/components/id-card";
import { Page } from "@/components/frame/page";

/* What a team gets with me that a list of projects can't say, each with the
   thing I did that shows it. */
const REASONS = [
  ["I finish what I start.", "My first client agreed a fixed price. I had their site designed, built and live in three weeks."],
  ["I say when I’m wrong.", "I tested my own rule engine blind, then published every warning it missed."],
  ["I make hard things clear.", "I’ve coached more than 50 tennis clients. If one explanation doesn’t land, I find another."],
  ["I can lead people.", "I ran a committee of eight, and joined two university tennis clubs into one."],
];
/* The four things a recruiter has to know before anything else. */
const FACTS = [
  ["Start", "Now"],
  ["Work rights", "Full, in Australia"],
  ["Where", "Adelaide, happy to move"],
  ["Degree", "Computer Science, AI major, 2026"],
];

export function About() {
  return (
    <Page id="about" title="About me">
      <IdCard>
        <figure className="about-photo">
          <Image
            src="/images/agrim-adelaide.webp"
            alt="Agrim by the river in Adelaide at night, with a lit stadium behind him"
            draggable={false}
            width={1200}
            height={1138}
            sizes="(min-width: 921px) 24vw, 100vw"
          />
        </figure>
        <p className="id-name" aria-hidden>
          Agrim Sharma
          <span>Software Engineer</span>
        </p>
        <dl className="about-facts">
          {FACTS.map(([term, fact]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{fact}</dd>
            </div>
          ))}
        </dl>
      </IdCard>
      <div className="bio">
        <p>
          I’m a software engineer who would rather ship <mark>something people use</mark> than perfect a prototype
          nobody sees. Here is what I’m like to work with.
        </p>
      </div>
      <ul className="about-why">
        {REASONS.map(([claim, proof]) => (
          <li key={claim}>
            <h3>{claim}</h3>
            <p>{proof}</p>
          </li>
        ))}
      </ul>
    </Page>
  );
}
