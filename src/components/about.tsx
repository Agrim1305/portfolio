import { Page } from "@/components/frame/page";
import { HowIWork } from "@/components/how-i-work";

const FACTS = [
  ["Degree", "Computer Science, AI major", "Adelaide University, December 2026"],
  ["Looking for", "Early-career software engineering roles", "Freelance projects too"],
  ["Work rights", "Full working rights in Australia", "Available now, happy to relocate"],
];

export function About() {
  return (
    <Page id="about" title="About me">
      <div className="bio">
        <p>
          I would rather ship <mark>something people use</mark> than perfect a prototype nobody sees. I also coach
          tennis, so I am used to explaining hard things simply.
        </p>
        <p>In December I returned to Viemo Capital as a software engineering contributor.</p>
      </div>
      <dl className="about-facts">
        {FACTS.map(([term, fact, more]) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{fact}</dd>
            <dd>{more}</dd>
          </div>
        ))}
      </dl>
      <HowIWork />
    </Page>
  );
}
