import Link from "next/link";
import { AskAgrim } from "@/components/ask-agrim";
import { Contact } from "@/components/contact";
import { NextButton } from "@/components/frame/next-button";
import { Opening } from "@/components/frame/opening";
import { Page } from "@/components/frame/page";
import { StepScroll } from "@/components/frame/step-scroll";
import { Hero } from "@/components/hero";
import { Nav } from "@/components/nav";
import { roles } from "@/lib/experience";
import { caseStudyPath, type Project } from "@/lib/projects";
import { FIRST_PROJECT, leadProjects, moreProjects } from "@/lib/sections";

function CaseLink({ project }: { project: Project }) {
  return (
    <Link href={caseStudyPath(project.slug)} prefetch={false}>
      How I built {project.title}
    </Link>
  );
}

/* The frame of the redesign. Hero and Contact are finished; every section
   between them is a placeholder in its right place, name and colours, with
   copy already on the site. */
export default function Home() {
  return (
    <>
      <Opening />
      <Nav />
      <main>
        <Hero />
        <Page id="experience" title="Viemo Capital">
          <ul className="page-list">
            {roles.map((r) => (
              <li key={r.id}>
                <h3>
                  {r.role}, {r.org}
                </h3>
                <p>{r.dates}</p>
                <p>{r.description}</p>
              </li>
            ))}
          </ul>
        </Page>
        {leadProjects.map((p) => {
          const id = `p-${p.slug}`;
          return (
            <Page key={id} id={id} title={p.title} anchor={id === FIRST_PROJECT ? "work" : undefined}>
              <p>{p.oneLiner}</p>
              <CaseLink project={p} />
            </Page>
          );
        })}
        <Page id="more" title="More work">
          <ul className="page-list">
            {moreProjects.map((p) => (
              <li key={p.slug}>
                <h3>{p.title}</h3>
                <p>{p.oneLiner}</p>
                <CaseLink project={p} />
              </li>
            ))}
          </ul>
        </Page>
        <Page id="checks" title="How I engineer">
          <p>I load-tested my own sign-in and measured three fixes. Putting the app and its database side by side won. It is my
            plan, and I have not moved the database yet.</p>
        </Page>
        <Page id="skills" title="What I can do">
          <p>TypeScript, Python, Java, React, Next.js, Node, PostgreSQL</p>
        </Page>
        <Page id="certs" title="Certifications">
          <ul className="page-list">
            <li>Azure Fundamentals (AZ-900), Microsoft</li>
            <li>Technology Job Simulation, Deloitte Australia</li>
            <li>Data Analytics Job Simulation, Deloitte Australia</li>
            <li>Partnering with AI in the Workplace, Datacom</li>
            <li>Career Access Mentoring Program, Adelaide University</li>
          </ul>
        </Page>
        <Page id="mentorship" title="Fourteen hours with a mentor from Google.">
          <p>One-on-one, with a full mock Google interview and a visit to the Google office in Sydney.</p>
        </Page>
        <Page id="court" title="Built on court">
          <p>
            I&apos;ve competed since I was a kid in India, from a top-90 national junior ranking to the Rafa Nadal
            Academy and university tennis in Australia. It taught me the habits I bring to work: training when no
            one&apos;s watching, competing under pressure, and coaching others to get better.
          </p>
        </Page>
        <Page id="about" title="About me">
          <p>
            I build the way I play tennis, which is to say I care about the boring part. Fifteen years on court teaches
            you that the good shots come out of a lot of unglamorous, repeatable work, and that following through when
            it stops being fun is most of the game.
          </p>
        </Page>
        <Contact />
      </main>
      <NextButton />
      <AskAgrim heroId="top" />
      <StepScroll />
    </>
  );
}
