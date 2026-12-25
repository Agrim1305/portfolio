import Image from "next/image";
import { Page } from "@/components/frame/page";
import { Out } from "@/components/story";

const HABITS = [
  { habit: "I think out loud.", why: "Every step, not only the answer." },
  { habit: "I expect the follow-up.", why: "The second question is part of it." },
  { habit: "I write for the reader.", why: "One resume, one role." },
];

const FACTS = [
  {
    fact: "Fourteen hours",
    detail: "One-on-one, over four to six months, through Adelaide University's Career Access Mentoring Program.",
  },
  {
    fact: "A full mock loop",
    detail: "An online assessment, then technical, behavioural and HR rounds. It was my first.",
  },
  {
    fact: "Real introductions",
    detail: "He introduced me to software engineers at Google and showed me around the Sydney office.",
  },
];

export function Mentorship() {
  return (
    <Page id="mentorship" title="Fourteen hours with a mentor from Google.">
      <div className="office">
        <Image src="/images/scenes/office.svg" alt="" fill unoptimized />
      </div>
      <p className="mentor-intro">
        My university matched me with Bart, an analyst at Google Threat Intelligence. Three habits stayed with me.
      </p>
      <div className="bento" data-visual>
        <figure>
          <Image
            src="/images/google/09-with-bart.webp"
            alt="Agrim and his mentor Bart in front of the G sculpture at Google Sydney"
            width={2000}
            height={1125}
            sizes="(min-width: 921px) 43vw, 100vw"
          />
          <figcaption>With Bart at Google Sydney</figcaption>
        </figure>
        {HABITS.map(({ habit, why }) => (
          <div key={habit}>
            <h3>{habit}</h3>
            <p>{why}</p>
          </div>
        ))}
        <figure>
          <Image
            src="/google-sydney-2.jpg"
            alt="Agrim beside a neon Google sign"
            width={1400}
            height={787}
            sizes="(min-width: 921px) 29vw, 100vw"
          />
        </figure>
      </div>
      <dl className="mentor-facts">
        {FACTS.map(({ fact, detail }) => (
          <div key={fact}>
            <dt>{fact}</dt>
            <dd>{detail}</dd>
          </div>
        ))}
      </dl>
      <p className="mentor-end">
        More than a year later, we still talk.
        <Out href="https://www.linkedin.com/feed/update/urn:li:activity:7376092779933835264/" className="pill">
          See the certificate
        </Out>
      </p>
    </Page>
  );
}
