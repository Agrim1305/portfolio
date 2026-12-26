import { Mail } from "lucide-react";
import { AskCard, HeroCloud } from "@/components/ask-agrim";
import { HeroCells } from "@/components/frame/hero-cells";
import { QuickRead } from "@/components/frame/quick-read";
import { SocialLinks } from "@/components/social-links";
import { roles } from "@/lib/experience";

/* The first screen. All of it is in the server's HTML, name first: the name
   is the largest paint and waits for nothing. `data-enter` marks what the
   opening brings in after the name (see boot-script.ts). */
export function Hero() {
  const [latest] = roles;
  return (
    <section id="top" className="page hero">
      <HeroCells />
      <div className="page-scroll">
        <div className="hero-words">
          <h1>Agrim Sharma</h1>
          <p className="hero-line" data-enter>
            I build software people actually use, from the backend to the AI on top.
          </p>
          <p className="hero-facts" data-enter>
            Computer Science (AI) graduate in Adelaide, most recently an {latest.role} at {latest.org}. My focus is backend, distributed systems and AI engineering, and
            I’m open to wider software roles. Full working rights in Australia, available now.
          </p>
          <div className="hero-contact" data-enter>
            <a href="mailto:agrimsh22@gmail.com" className="hero-email" aria-label="Email agrimsh22@gmail.com">
              <Mail aria-hidden />
              <span className="wide-only">agrimsh22@gmail.com</span>
            </a>
            <SocialLinks />
            <QuickRead />
          </div>
        </div>
        <div className="hero-foot">
          {/* Aris sits on the box's top edge. From md up with motion allowed
              the chat's own cloud takes this place and flies from here to the
              corner, taking the box with it (see dock.tsx). */}
          <div className="hero-ask" data-enter>
            <div id="hero-cloud">
              <HeroCloud />
            </div>
            <div id="ask-card">
              <AskCard />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
