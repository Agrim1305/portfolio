import { FileText, Mail } from "lucide-react";
import { AskCard, HeroCloud } from "@/components/ask-agrim";
import { FactIcon } from "@/components/fact-icon";
import { HeroCells } from "@/components/frame/hero-cells";
import { QuickRead } from "@/components/frame/quick-read";
import { GithubIcon, LinkedinIcon } from "@/components/social-links";
import { roles } from "@/lib/experience";
import { GITHUB_URL, LINKEDIN_URL } from "@/lib/links";

const LINKS = [
  { name: "GitHub", href: GITHUB_URL, icon: <GithubIcon /> },
  { name: "LinkedIn", href: LINKEDIN_URL, icon: <LinkedinIcon /> },
  { name: "Email", href: "mailto:agrimsh22@gmail.com", icon: <Mail aria-hidden /> },
  { name: "Resume", href: "/resume.pdf", icon: <FileText aria-hidden /> },
];

/* The first screen: who I am, the 30-second version, ways to reach me down the
   side, and a line to ask Aris on. All of it is in the server's HTML, name
   first: the name is the largest paint and waits for nothing. `data-enter`
   marks what the opening brings in after the name (see boot-script.ts). */
export function Hero() {
  const [latest] = roles;
  // On a phone, only what a recruiter checks first, one fact to a line.
  const facts = [
    { icon: "system" as const, fact: `Most recently at ${latest.org}` },
    { icon: "cap" as const, fact: "Computer Science (AI) graduate" },
    { icon: "globe" as const, fact: "Full working rights in Australia" },
  ];
  return (
    <section id="top" className="page hero">
      <HeroCells />
      <div className="page-scroll">
        <div className="hero-words">
          <h1>Agrim Sharma</h1>
          <p className="hero-line" data-enter>
            Backend engineer. I make AI systems reliable and secure.
          </p>
          <p className="hero-facts" data-enter>
            I fixed a bug that quietly stopped an AI from taking meeting notes, built a sign-in that held against 1,200 simulated attacks, and made a tool that checks an AI
            agent’s plan before it writes any code.
          </p>
          <p className="hero-facts hero-now" data-enter>
            Computer Science (AI) graduate in Adelaide. Full working rights in Australia. Available now.
          </p>
          <ul className="hero-list" data-enter>
            {facts.map(({ icon, fact }) => (
              <li key={fact}>
                <FactIcon name={icon} />
                {fact}
              </li>
            ))}
          </ul>
        </div>
        <div className="hero-reach" data-enter>
          <QuickRead />
          <ul className="hero-ring">
            {LINKS.map(({ name, href, icon }) => (
              <li key={name}>
                <a href={href} {...(!href.startsWith("mailto") && { target: "_blank", rel: "noopener noreferrer" })}>
                  {icon}
                  <span>{name}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
        {/* Aris has the seat at the start of the line. From md up with motion
            allowed the chat's own cloud takes it and flies from here to the
            corner, taking the line with it (see dock.tsx). */}
        <div className="hero-ask" data-enter>
          <div id="hero-cloud">
            <HeroCloud />
          </div>
          <div id="ask-card">
            <AskCard />
          </div>
        </div>
      </div>
    </section>
  );
}
