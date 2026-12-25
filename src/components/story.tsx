import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { roles } from "@/lib/experience";
import {
  caseStudyPath,
  projects,
  type Growth,
  type Metric,
  type Project,
  type ProjectMedia,
  type ProjectScreen,
  type Star,
  type Telling,
} from "@/lib/projects";
import { mergerPhoto, type Photo } from "@/lib/stories";
import { ClicksChart } from "@/components/clicks-chart";
import { leadProjects, moreProjects } from "@/lib/sections";
import "@/app/story.css";

/* A story: Situation, Task, Action, Result in everyday words, with the detail
   an engineer wants folded underneath each. The window a home page button
   opens (story-window.tsx) and the /projects/[slug] page both render it, so
   the two can never differ. */

type Theme = { cover: string; accent: string; ink: string; title?: string };

export const THEMES: Record<string, Theme> = {
  internship: { cover: "#101a3d", accent: "#ff7a35", ink: "#1f0e05" },
  president: { cover: "#0b6b4e", accent: "#d9ee4c", ink: "#14200a" },
  coaching: { cover: "#5c6b12", accent: "#d9ee4c", ink: "#14200a" },
  "decision-guard": { cover: "#0b2f6e", accent: "#0c66e4", ink: "#fff", title: "#fff" },
  metaplay: { cover: "#1d0d14", accent: "#ff7d92", ink: "#22040b" },
  pathfinder: { cover: "#0f1b2d", accent: "#74acff", ink: "#06152b" },
  "adelaide-rising-stars": { cover: "#12316f", accent: "#d9ee3f", ink: "#0b1c49" },
  "portfolio-ai-assistant": { cover: "#21130c", accent: "#ff9142", ink: "#1f0e05" },
  "pacific-village-explorer": { cover: "#0a5872", accent: "#ffe3a3", ink: "#06303d" },
  "concurrent-video-player": { cover: "#14131f", accent: "#a99bff", ink: "#151022" },
};

export const PARTS = ["Situation", "Task", "Action", "Result"] as const;

const inOrder = [...leadProjects, ...moreProjects];

export const shortTitle = (p: Project) => p.shortTitle ?? p.title;
export const isStory = (id: string | undefined): id is string => id !== undefined && id in THEMES;
export function storyTitle(id: string) {
  const role = roles.find((r) => r.id === id);
  return role ? (role.title ?? role.org) : shortTitle(projects.find((p) => p.slug === id)!);
}
/* The sheet that brings a story in (page-cover.ts). */
export const storyLook = (id: string) => ({
  background: THEMES[id].cover,
  ink: THEMES[id].title ?? THEMES[id].accent,
  name: storyTitle(id),
});
export const storyLinks = (id: string) => projects.find((p) => p.slug === id)?.links ?? [];
/* Round the projects and back to the first; the roles lead into them. */
export const storyAfter = (id: string) =>
  id === "president" ? "coaching" : inOrder[(inOrder.findIndex((p) => p.slug === id) + 1) % inOrder.length].slug;

/* Puts one phrase of a sentence under the highlighter. */
export function marked(text: string, phrase: string) {
  const [before, after] = text.split(phrase);
  return after === undefined ? (
    text
  ) : (
    <>
      {before}
      <mark>{phrase}</mark>
      {after}
    </>
  );
}

export function Out({ href, children, ...rest }: React.ComponentProps<"a">) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" {...rest}>
      {children}
      <ArrowUpRight aria-hidden />
    </a>
  );
}

function Numbers({ numbers }: { numbers: Metric[] }) {
  return (
    <dl className="story-numbers">
      {numbers.map(({ value, label, proof }) => (
        <div key={label}>
          <dt>
            {proof ? (
              <Out href={proof.url}>
                {label}
                <span className="sr-only"> ({proof.label})</span>
              </Out>
            ) : (
              label
            )}
          </dt>
          <dd data-long={value.length > 8 || undefined}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Picture({
  picture,
  sizes,
  children = picture.caption,
}: {
  picture: ProjectScreen & { caption?: string };
  sizes: string;
  /** What stands under it: its caption, or where it was taken. */
  children?: React.ReactNode;
}) {
  return (
    <figure>
      <Image src={picture.src} alt={picture.alt} width={picture.width} height={picture.height} sizes={sizes} />
      {children && <figcaption>{children}</figcaption>}
    </figure>
  );
}

function DeepDive({ dive }: { dive: NonNullable<Star["deepDive"]> }) {
  return (
    <details>
      <summary>{dive.title}</summary>
      {dive.body.map((p) => (
        <p key={p}>{p}</p>
      ))}
      {dive.code && (
        <>
          {/* Focusable, so the keyboard can scroll a long line too. */}
          <pre tabIndex={0} role="region" aria-label={`Code from ${dive.code.file}`}>
            <code>{dive.code.source}</code>
          </pre>
          <p>
            <Out href={dive.code.url}>Read {dive.code.file} on GitHub</Out>
          </p>
        </>
      )}
    </details>
  );
}

function Detail({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details>
      <summary>{title}</summary>
      <p>{children}</p>
    </details>
  );
}

const bare = (title: string) => title.replace(/\.$/, "");

function Story({
  title,
  theme,
  facts,
  telling,
  star,
  numbers,
  media,
  growth,
  pictures = [],
  more = "For engineers",
  engineers,
  level,
  top,
  foot,
}: {
  title: string;
  theme: Theme;
  facts: [term: string, fact: string][];
  telling: Telling;
  star?: Star;
  numbers: Metric[];
  media?: ProjectMedia | Photo;
  growth?: Growth;
  pictures?: (ProjectScreen & { caption?: string })[];
  /** What the last part is called, and what it holds besides the star. */
  more?: string;
  engineers: React.ReactNode;
  /** The title's heading level: 1 on a page of its own, 2 in the window. */
  level: 1 | 2;
  /** Above the title, and under the facts. */
  top?: { back: React.ReactNode; links: React.ReactNode };
  foot: React.ReactNode;
}) {
  const Title: "h1" | "h2" = `h${level}`;
  const Part = level === 1 ? "h2" : "h3";
  const Step = level === 1 ? "h3" : "h4";
  // The lesson's first sentence is the one to remember.
  const [, lesson, rest] = star?.learned?.match(/^(.*?\.)(?:\s+(.*))?$/) ?? [];
  const told = telling.steps.map((s) => s.action);
  return (
    <article
      className="story"
      style={
        {
          "--cover": theme.cover,
          "--accent-1": theme.accent,
          "--on-accent": theme.ink,
          "--title": theme.title ?? theme.accent,
        } as React.CSSProperties
      }
    >
      <header className="story-cover">
        <div className="story-wrap">
          {top?.back}
          <Title id="story-title">{title}</Title>
          <p>{marked(telling.about, telling.mark)}</p>
          <dl>
            {facts.map(([term, fact]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{fact}</dd>
              </div>
            ))}
          </dl>
          {top?.links}
        </div>
      </header>

      <section data-part="Situation">
        <div className="story-wrap">
          <Part>Situation</Part>
          <p className="story-big">{telling.situation}</p>
          {media && (
            <Picture picture={media} sizes="(min-width: 1060px) 980px, 100vw">
              {"kind" in media && media.kind === "browser" ? <Out href={media.href}>{media.url}</Out> : undefined}
            </Picture>
          )}
        </div>
      </section>

      <section data-part="Task">
        <div className="story-wrap">
          <Part>Task</Part>
          <p className="story-big">{telling.task}</p>
        </div>
      </section>

      <section data-part="Action">
        <div className="story-wrap">
          <Part>Action</Part>
          <ol className="story-steps">
            {telling.steps.map(({ title, line, action }) => (
              <li key={title}>
                <Step>{title}</Step>
                <p>{line}</p>
                {star && action !== undefined && (
                  <Detail title="How it works underneath">
                    <strong>{star.actions[action].title}</strong> {star.actions[action].detail}
                  </Detail>
                )}
              </li>
            ))}
          </ol>
        </div>
      </section>

      {telling.flow && (
        <section>
          <div className="story-wrap">
            <Part>How it works</Part>
            <ol className="story-flow">
              {telling.flow.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {telling.demo && (
        <section>
          <div className="story-wrap">
            <Part>{telling.demo.title}</Part>
            {telling.demo.text.map((p) => (
              <p key={p}>{p}</p>
            ))}
            <dl className="story-list">
              {telling.demo.facts.map(([term, fact]) => (
                <div key={term}>
                  <dt>{term}</dt>
                  <dd>{fact}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      )}

      {growth && (
        <section>
          <div className="story-wrap">
            <Part>What Google shows</Part>
            <p className="story-big">{marked(growth.line, growth.mark)}</p>
            <figure className="story-chart">
              <ClicksChart clicks={growth.clicks} large />
              <figcaption>{growth.source}</figcaption>
            </figure>
            <dl className="story-facts">
              {growth.facts.map(({ value, label }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <Step className="story-next-job">What comes next</Step>
            <p>{growth.next}</p>
          </div>
        </section>
      )}

      <section className="story-result" data-part="Result">
        <div className="story-wrap">
          <Part>Result</Part>
          <Numbers numbers={numbers} />
          {lesson && (
            <>
              <p className="story-label">What I took from it</p>
              <p className="story-lesson">{lesson}</p>
            </>
          )}
          {rest && <p>{rest}</p>}
        </div>
      </section>

      <section className="story-more">
        <div className="story-wrap">
          <Part>{more}</Part>
          {star && (
            <>
              <Detail title="The situation in full">{star.situation}</Detail>
              <Detail title="The task in full">{star.task}</Detail>
              {star.actions.map(
                (a, i) =>
                  !told.includes(i) && (
                    <Detail key={a.title} title={bare(a.title)}>
                      {a.detail}
                    </Detail>
                  ),
              )}
              {star.deepDive && <DeepDive dive={star.deepDive} />}
              <Detail title="The full result">{star.result}</Detail>
            </>
          )}
          {engineers}
          {pictures.length > 0 && (
            <div className="story-pictures">
              {pictures.map((p) => (
                <Picture key={p.src} picture={p} sizes="(min-width: 1060px) 480px, 100vw" />
              ))}
            </div>
          )}
          <div className="story-foot">{foot}</div>
        </div>
      </section>
    </article>
  );
}

/* The sections with something to try. */
const TRY = ["decision-guard", "metaplay", "pathfinder"];

/* The story behind `id`: a project's slug, or a role's id. */
export function StoryOf({ id, level }: { id: string; level: 1 | 2 }) {
  const after = storyAfter(id);
  const project = projects.find((p) => p.slug === id);
  const role = roles.find((r) => r.id === id);
  const links = project?.links.map((l) => (
    <Out key={l.label} href={l.url} className="pill">
      {l.label}
    </Out>
  ));
  const shared = {
    theme: THEMES[id],
    level,
    foot: (
      <>
        {links}
        {/* In the window this swaps the next story in (see story-window.tsx). */}
        <a href={caseStudyPath(after)} data-expand={level === 2 ? after : undefined} className="pill story-next">
          Next story: {storyTitle(after)}
        </a>
      </>
    ),
  };
  if (role) {
    // The photo of the thing itself opens the story; the rest close it.
    const first = role.photos.find((p) => p === mergerPhoto) ?? role.photos[0];
    return (
      <Story
        {...shared}
        title={storyTitle(id)}
        facts={[
          ["My role", id === "president" ? `${role.role}, ${role.org}` : role.role],
          ["When", role.dates],
        ]}
        telling={role.telling!}
        star={role.story}
        numbers={role.stats}
        media={first}
        pictures={role.photos.filter((p) => p !== first)}
        more={role.story ? undefined : "The full story"}
        engineers={
          role.story ? (
            <p className="story-stack">The code is private, so there are no links here.</p>
          ) : (
            <>
              <p className="story-stack">{role.description}</p>
              {role.beats?.map(({ label, text }) => (
                <Detail key={label} title={label}>
                  {text}
                </Detail>
              ))}
            </>
          )
        }
      />
    );
  }
  if (!project) return null;
  return (
    <Story
      {...shared}
      title={shortTitle(project)}
      facts={[
        ["My role", project.role],
        ["When", project.period],
        ["Status", project.status],
      ]}
      telling={project.telling}
      star={project}
      numbers={project.metrics ?? []}
      media={project.media}
      growth={project.growth}
      pictures={[...(project.screens ?? []), ...(project.gallery ?? [])]}
      engineers={
        <>
          <p className="story-stack">{project.oneLiner}</p>
          <p className="story-stack">
            <b>Stack</b> {project.stack.join(" · ")}
          </p>
          {project.privateNote && <p className="story-stack">{project.privateNote}.</p>}
        </>
      }
      top={
        level === 1
          ? {
              back: (
                <Link href="/#work" prefetch={false} className="story-back">
                  All projects
                </Link>
              ),
              links: (
                <div className="story-links">
                  {links}
                  {TRY.includes(id) && (
                    <a href={`/#p-${id}`} className="pill">
                      Try it
                    </a>
                  )}
                </div>
              ),
            }
          : undefined
      }
    />
  );
}
