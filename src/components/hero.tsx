import { FileText, Mail } from "lucide-react";
import { AskCard, HeroCloud } from "@/components/ask-agrim";
import { FactIcon } from "@/components/fact-icon";
import { HeroCells } from "@/components/frame/hero-cells";
import { QuickRead } from "@/components/frame/quick-read";
import { GITHUB_URL, GithubIcon, LINKEDIN_URL, LinkedinIcon } from "@/components/social-links";
import { roles } from "@/lib/experience";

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
  // On a phone, the same facts one to a line. A name is never split over two.
  const facts = [
    { icon: "system" as const, fact: "Backend, distributed systems, AI" },
    { icon: "voice" as const, fact: `${latest.role}, ${latest.org.replace(" ", "\u00a0")}` },
    { icon: "cap" as const, fact: "Computer Science (AI) graduate" },
    { icon: "globe" as const, fact: "Adelaide, full working rights, available\u00a0now" },
  ];
  return (
    <section id="top" className="page hero">
      <HeroCells />
      <div className="page-scroll">
        <div className="hero-words">
          <h1>Agrim Sharma</h1>
          <p className="hero-line" data-enter>
            I build software that people use, from the backend to the AI on top.
          </p>
          <p className="hero-facts" data-enter>
            Computer Science (AI) graduate in Adelaide, most recently an {latest.role} at {latest.org}. My focus is backend, distributed systems and AI engineering, and
            I’m open to wider software roles. Full working rights in Australia, available now.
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
