"use client";

import Image from "next/image";
import { useState } from "react";
import { Page } from "@/components/frame/page";
import { Out } from "@/components/story";

const CERTIFICATIONS = [
  {
    name: "Azure Fundamentals",
    from: "Microsoft",
    when: "AZ-900 exam, August 2026",
    about: "How cloud computing works, what each Azure service is for, and how to control cost and access.",
    logo: { src: "microsoft-certified-fundamentals-badge", width: 46, height: 46 },
  },
  {
    name: "Technology Job Simulation",
    from: "Deloitte Australia",
    when: "Job simulation, 2026",
    about: "Practice coding tasks set by Deloitte, done online.",
    logo: { src: "deloitte", width: 101, height: 19 },
  },
  {
    name: "Data Analytics Job Simulation",
    from: "Deloitte Australia",
    when: "Job simulation, 2026",
    about: "Practice data tasks set by Deloitte, done online, with Tableau.",
    logo: { src: "deloitte", width: 101, height: 19 },
  },
  {
    name: "Partnering with AI in the Workplace",
    from: "Datacom",
    when: "2026",
    about: "Where AI helps in everyday work, and where a person should decide.",
    logo: { src: "datacom", width: 101, height: 19 },
  },
];

/* A wallet: pick a card and it lifts out, with its details beside it. */
export function Certifications() {
  const [at, setAt] = useState(0);
  const { name, from, when, about } = CERTIFICATIONS[at];
  return (
    <Page id="certs" title="Certifications">
      <div className="cert-detail">
        <div aria-live="polite">
          <h3>{name}</h3>
          <p>
            {from}. {when}.
          </p>
          <p>{about}</p>
        </div>
        <Out
          href="https://www.linkedin.com/in/agrim-sharma-821788302/details/certifications/"
          className="pill pill-main"
        >
          Verify on LinkedIn
        </Out>
      </div>
      <div data-visual className="wallet" role="group" aria-label="Certificates">
        {CERTIFICATIONS.map(({ name, from, logo }, i) => (
          <button
            key={name}
            type="button"
            aria-pressed={i === at}
            data-up={i <= at || undefined}
            style={{ "--i": i } as React.CSSProperties}
            onClick={() => setAt(i)}
            onPointerEnter={(e) => e.pointerType === "mouse" && setAt(i)}
          >
            {name}
            <Image src={`/images/credentials/${logo.src}.svg`} alt={from} width={logo.width} height={logo.height} unoptimized />
          </button>
        ))}
        <p>Agrim Sharma</p>
      </div>
    </Page>
  );
}
