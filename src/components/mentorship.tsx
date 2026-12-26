import Image from "next/image";
import { Page } from "@/components/frame/page";
import { Seen } from "@/components/seen";
import { Out } from "@/components/story";

const HABITS = [
  { habit: "I show my thinking.", why: "I say each step out loud, not only the answer." },
  { habit: "I expect the next question.", why: "A follow-up is part of the answer, so I prepare for it." },
  { habit: "I choose work on purpose.", why: "I pick what to build by where I want to be in a few years." },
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
    <Page id="mentorship" title="What I learned from a mentor at Google.">
      <div className="office">
        <Image src="/images/scenes/office.svg" alt="" fill unoptimized loading="eager" />
      </div>
      <p className="mentor-intro">
        My university matched me with Bart, an analyst at Google Threat Intelligence. These habits come from him.
      </p>
      <Seen className="bento">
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
      </Seen>
      <Seen as="dl" className="mentor-facts">
        {FACTS.map(({ fact, detail }) => (
          <div key={fact}>
            <dt>{fact}</dt>
            <dd>{detail}</dd>
          </div>
        ))}
      </Seen>
      <p className="mentor-end">
        <span>
          More than a year later, Bart still guides me in my career, and many of my engineering habits come from
          our talks.
        </span>
        <Out href="https://www.linkedin.com/feed/update/urn:li:activity:7376092779933835264/" className="pill">
          See the certificate
        </Out>
      </p>
    </Page>
  );
}
