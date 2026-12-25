import { AskAgrim } from "@/components/ask-agrim";
import { About } from "@/components/about";
import { Certifications } from "@/components/certifications";
import { Court } from "@/components/court";
import { Contact } from "@/components/contact";
import { Engineering } from "@/components/engineering";
import { NextButton } from "@/components/frame/next-button";
import { Opening } from "@/components/frame/opening";
import { StepScroll } from "@/components/frame/step-scroll";
import { Hero } from "@/components/hero";
import { Mentorship } from "@/components/mentorship";
import { MoreWork } from "@/components/more-work";
import { Nav } from "@/components/nav";
import { ProjectSection } from "@/components/project-section";
import { Skills } from "@/components/skills";
import { StoryWindow } from "@/components/story-window";
import { Viemo } from "@/components/viemo";
import { leadProjects } from "@/lib/sections";
import { STEP_SCROLL } from "@/lib/step-mode";
import "./sections.css";

export default function Home() {
  return (
    <>
      <Opening />
      <a href="#top" className="skip-link">
        Skip to the main content
      </a>
      <Nav />
      <main>
        <Hero />
        <Viemo />
        {leadProjects.map((p) => (
          <ProjectSection key={p.slug} project={p} />
        ))}
        <MoreWork />
        <Engineering />
        <Skills />
        <Certifications />
        <Mentorship />
        <Court />
        <About />
        <Contact />
      </main>
      {STEP_SCROLL && <NextButton />}
      <AskAgrim heroId="top" />
      <StoryWindow />
      <StepScroll />
    </>
  );
}
