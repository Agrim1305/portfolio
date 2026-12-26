import Image from "next/image";
import { ClicksChart } from "@/components/clicks-chart";
import { Demo } from "@/components/demo";
import { Engineering } from "@/components/engineering";
import { GithubIcon } from "@/components/social-links";
import { marked, Out, shortTitle, THEMES } from "@/components/story";
import { Typed } from "@/components/typed";
import { caseStudyPath, type Growth, type Project, type ProjectMedia } from "@/lib/projects";
import { sections } from "@/lib/sections";

export const SCENES: Record<string, string> = {
  "decision-guard": "/images/scenes/jira.svg",
  metaplay: "/images/scenes/shelf.svg",
  pathfinder: "/images/scenes/city.webp",
  "adelaide-rising-stars": "/images/scenes/lines.svg",
};
// What a link is called here, where there is less room.
const SHORT: Record<string, string> = { "Watch the demo": "Demo video", "Live demo": "Open the app" };

/* A client's site has nothing to try, so its screen shows the site and what
   happened next. */
function Client({ media, growth }: { media: ProjectMedia; growth: Growth }) {
  return (
    <div className="client">
      <div className="client-pictures">
        <Image
          src={media.src}
          alt={media.alt}
          width={media.width}
          height={media.height}
          sizes="(min-width: 921px) 60vw, 1px"
        />
        <figure>
          <figcaption>Clicks from Google, in the 28 days before each date</figcaption>
          <ClicksChart clicks={growth.clicks} />
        </figure>
      </div>
      <dl>
        {growth.short.map(({ value, label }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/* Its story first, then its own links, the live one before the source. */
export function ProjectLinks({ project }: { project: Project }) {
  const name = shortTitle(project);
  const links = [...project.links].sort((a, b) => Number(b.accent ?? 0) - Number(a.accent ?? 0));
  return (
    <div className="project-links arrive" style={{ "--i": 1 } as React.CSSProperties}>
      <a
        href={caseStudyPath(project.slug)}
        data-expand={project.slug}
        aria-label={`How I built it: ${name}`}
        className="pill pill-main"
      >
        How I built it
      </a>
      {links.map((l) =>
        l.label === "Source" ? (
          <a
            key={l.label}
            href={l.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Source code for ${name}`}
            className="pill"
          >
            <GithubIcon />
          </a>
        ) : (
          <Out key={l.label} href={l.url} className="pill">
            {SHORT[l.label] ?? l.label}
          </Out>
        ),
      )}
    </div>
  );
}

/* A lead project's screen: what it is on one side, something to try on the
   other. */
export function ProjectSection({ project }: { project: Project }) {
  const id = `p-${project.slug}`;
  const { background, ink } = sections.find((s) => s.id === id)!;
  const { accent, ink: onAccent } = THEMES[project.slug];
  const { line, number } = project.screen;
  const name = shortTitle(project);
  const { host, pathname } = new URL(project.links.find((l) => l.accent)?.url ?? project.links[0].url);
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="page project"
      data-project={project.slug}
      style={
        { background, color: ink, "--cover": background, "--accent-1": accent, "--on-accent": onAccent } as React.CSSProperties
      }
    >
      {/* Hidden as well as unnamed: Safari reads out the words inside an SVG. */}
      <Image src={SCENES[project.slug]} alt="" aria-hidden fill sizes="100vw" loading="eager" className="project-scene" />
      <div className="page-scroll" role="group" aria-labelledby={`${id}-title`}>
        <div className="project-in">
          <div className="project-text">
            <h2 id={`${id}-title`}>{name}</h2>
            <Typed section={id} className="project-line">
              {line}
            </Typed>
            <p className="project-about arrive">{marked(project.telling.about, project.telling.mark)}</p>
            <p className="project-number arrive">
              <b>{number.value}</b> <span>{number.label}</span>
            </p>
            <ProjectLinks project={project} />
          </div>
          <div className="project-demo arrive" style={{ "--i": 1 } as React.CSSProperties}>
            {project.growth && project.media ? (
              <Client media={project.media} growth={project.growth} />
            ) : (
              <Demo slug={project.slug} address={(host + pathname).replace(/\/$/, "")}>
                {project.media && (
                  <Image
                    src={project.media.src}
                    alt={project.media.alt}
                    width={project.media.width}
                    height={project.media.height}
                    sizes="(min-width: 921px) 60vw, 100vw"
                    className="demo-still"
                  />
                )}
              </Demo>
            )}
          </div>
        </div>
        {project.slug === "metaplay" && <Engineering />}
      </div>
    </section>
  );
}
