import type { Metadata } from "next";
import { AskAgrim } from "@/components/ask-agrim";
import { About } from "@/components/about";
import { Certifications } from "@/components/certifications";
import { Court, COURT_PANELS } from "@/components/court";
import { Contact } from "@/components/contact";
import { NextButton } from "@/components/frame/next-button";
import { Opening } from "@/components/frame/opening";
import { Rooms } from "@/components/frame/rooms";
import { Track } from "@/components/frame/track";
import { StepScroll } from "@/components/frame/step-scroll";
import { HOW_STEPS, HowIWork } from "@/components/how-i-work";
import { Hero } from "@/components/hero";
import { Mentorship } from "@/components/mentorship";
import { Nav } from "@/components/nav";
import { ProjectSection } from "@/components/project-section";
import { Skills } from "@/components/skills";
import { GITHUB_URL, LINKEDIN_URL } from "@/components/social-links";
import { StoryWindow } from "@/components/story-window";
import { Viemo } from "@/components/viemo";
import { WINDOWS, WorkWall } from "@/components/work-wall";
import { leadProjects } from "@/lib/sections";
import { SKILLS } from "@/lib/skills";
import "./sections.css";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const PERSON = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: "Agrim Sharma",
  url: "https://agrimsharma.com",
  image: "https://agrimsharma.com/images/agrim-adelaide.webp",
  jobTitle: "Software engineer",
  address: { "@type": "PostalAddress", addressLocality: "Adelaide", addressCountry: "AU" },
  alumniOf: { "@type": "CollegeOrUniversity", name: "Adelaide University" },
  sameAs: [GITHUB_URL, LINKEDIN_URL],
};

const ROOMS = {
  experience: <Viemo />,
  ...Object.fromEntries(leadProjects.map((p) => [`p-${p.slug}`, <ProjectSection key={p.slug} project={p} />])),
};

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(PERSON) }} />
      <Opening />
      <a href="#top" className="skip-link">
        Skip to the main content
      </a>
      <Nav />
      <main>
        <Track>
          <Hero />
        </Track>
        <Track way="pill" turns={WINDOWS}>
          <WorkWall />
        </Track>
        {/* Without JavaScript nothing opens a room, so each is read here. */}
        <noscript>{Object.values(ROOMS)}</noscript>
        <Track turns={SKILLS.length}>
          <Skills />
        </Track>
        <Track>
          <Certifications />
        </Track>
        <Track>
          <Mentorship />
        </Track>
        <Track turns={COURT_PANELS}>
          <Court />
        </Track>
        <Track>
          <About />
        </Track>
        <Track turns={HOW_STEPS}>
          <HowIWork />
        </Track>
        <Track way="squares">
          <Contact />
        </Track>
      </main>
      <Rooms pages={ROOMS} />
      <NextButton />
      <AskAgrim heroId="top" />
      <StoryWindow />
      <StepScroll />
    </>
  );
}
