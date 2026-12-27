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
import { Engineering } from "@/components/engineering";
import { ClicksChart } from "@/components/clicks-chart";
import { leadProjects, moreProjects } from "@/lib/sections";
import "@/app/story.css";

/* A story: Situation, Task, Action, Result in everyday words, with the detail
   an engineer wants in smaller words under each. Nothing is folded away: it
   is all there for the scrolling. The window a home page button
   opens (story-window.tsx) and the /projects/[slug] page both render it, so
   the two can never differ. */

type Theme = { cover: string; accent: string; ink: string; title?: string; scene?: string };

export const THEMES: Record<string, Theme> = {
  internship: { cover: "#17191d", accent: "#ff7a35", ink: "#1f0e05" },
  president: { cover: "#0b6b4e", accent: "#d9ee4c", ink: "#14200a" },
  coaching: { cover: "#5c6b12", accent: "#d9ee4c", ink: "#14200a" },
  "decision-guard": { cover: "#0b2f6e", accent: "#0c66e4", ink: "#fff", title: "#fff", scene: "/images/scenes/jira.svg" },
  metaplay: { cover: "#1d0d14", accent: "#ff7d92", ink: "#22040b", scene: "/images/scenes/shelf.svg" },
  pathfinder: { cover: "#0f1b2d", accent: "#74acff", ink: "#06152b", scene: "/images/scenes/city.webp" },
  "adelaide-rising-stars": { cover: "#12316f", accent: "#d9ee3f", ink: "#0b1c49", scene: "/images/scenes/lines.svg" },
  "portfolio-ai-assistant": { cover: "#21130c", accent: "#ff9142", ink: "#1f0e05", scene: "/images/scenes/pages.svg" },
  "pacific-village-explorer": { cover: "#0a5872", accent: "#ffe3a3", ink: "#06303d", scene: "/images/scenes/sea.svg" },
  "concurrent-video-player": { cover: "#14131f", accent: "#a99bff", ink: "#151022", scene: "/images/scenes/film.svg" },
};

export const PARTS = ["Situation", "Task", "Action", "Result"] as const;

const inOrder = [...leadProjects, ...moreProjects];

export const shortTitle = (p: Project) => p.shortTitle ?? p.title;
export const isStory = (id: string | undefined): id is string => id !== undefined && id in THEMES;
export function storyTitle(id: string) {
  const role = roles.find((r) => r.id === id);
  return role ? (role.title ?? role.org) : shortTitle(projects.find((p) => p.slug === id)!);
}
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

/* A big line in words of their own, which fill in as it is read (see
   story-motion.ts). */
function Filling({ text }: { text: string }) {
  return (
    <p className="story-big" data-fill>
      {text.split(" ").map((w, i) => (
        <span key={i}>{w} </span>
      ))}
    </p>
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

const bare = (title: string) => title.replace(/\.$/, "");

/* One part of it: its name, which stays beside it while it is read. */
function Part({ as: Name, name, children, ...rest }: { as: "h2" | "h3"; name: string } & React.ComponentProps<"section">) {
  return (
    <section {...rest}>
      <div className="story-wrap story-row">
        <Name>{name}</Name>
        <div className="story-body">{children}</div>
      </div>
    </section>
  );
}

function Story({
  title,
  theme,
  facts,
  number,
  telling,
  star,
  numbers,
  media,
  growth,
  pictures = [],
  lab = false,
  notes = [],
  engineers,
  level,
  top,
  foot,
}: {
  title: string;
  theme: Theme;
  facts: [term: string, fact: string][];
  /** The one to remember it by, on the cover. */
  number?: Omit<Metric, "proof">;
  telling: Telling;
  star?: Star;
  numbers: Metric[];
  media?: ProjectMedia | Photo;
  growth?: Growth;
  pictures?: (ProjectScreen & { caption?: string })[];
  /** MetaPlay's: what broke, to break and fix again. */
  lab?: boolean;
  /** What the last part holds besides the star. */
  notes?: { title: string; detail: string }[];
  engineers: React.ReactNode;
  /** The title's heading level: 1 on a page of its own, 2 in the window. */
  level: 1 | 2;
  /** Above the title, and under the facts. */
  top?: { back: React.ReactNode; links: React.ReactNode };
  foot: React.ReactNode;
}) {
  const Title: "h1" | "h2" = `h${level}`;
  const as = level === 1 ? "h2" : "h3";
  const Step = level === 1 ? "h3" : "h4";
  // The lesson's first sentence is the one to remember.
  const [, lesson, rest] = star?.learned?.match(/^(.*?\.)(?:\s+(.*))?$/) ?? [];
  const told = [...telling.steps.map((s) => s.action), ...(telling.repeats ?? [])];
  const dive = star?.deepDive;
  const untold = [...(star?.actions.filter((_, i) => !told.includes(i)) ?? []), ...notes];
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
          <div className="story-intro">
            {top?.back}
            <Title id="story-title">{title}</Title>
            <p>{marked(telling.about, telling.mark)}</p>
            {number && (
              <p className="story-number">
                <b>{number.value}</b> <span>{number.label}</span>
              </p>
            )}
            {top?.links}
          </div>
          {media ? (
            <Picture picture={media} sizes="(min-width: 921px) 46vw, 100vw">
              {"kind" in media && media.kind === "browser" ? <Out href={media.href}>{media.url}</Out> : undefined}
            </Picture>
          ) : (
            theme.scene && (
              <figure>
                <Image src={theme.scene} alt="" aria-hidden width={1600} height={1000} sizes="(min-width: 921px) 46vw, 100vw" />
              </figure>
            )
          )}
          <dl>
            {facts.map(([term, fact]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{fact}</dd>
              </div>
            ))}
          </dl>
        </div>
      </header>

      <Part as={as} name="Situation" data-part="Situation">
        <Filling text={telling.situation} />
        {telling.situationMore && <p className="story-detail">{telling.situationMore}</p>}
      </Part>

      <Part as={as} name="Task" data-part="Task">
        <Filling text={telling.task} />
        {telling.taskMore && <p className="story-detail">{telling.taskMore}</p>}
      </Part>

      <Part as={as} name="Action" data-part="Action">
        <ol className="story-steps">
          {telling.steps.map(({ title, line, action }) => (
            <li key={title}>
              <Step>{title}</Step>
              <p>{line}</p>
              {star && action !== undefined && <p className="story-detail">{star.actions[action].detail}</p>}
            </li>
          ))}
        </ol>
      </Part>

      {lab && <Engineering heading={as} />}

      {telling.flow && (
        <Part as={as} name="How it works">
          <ol className="story-flow">
            {telling.flow.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ol>
        </Part>
      )}

      {growth && (
        <Part as={as} name="What Google shows">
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
          <p className="story-detail">{growth.next}</p>
        </Part>
      )}

      <Part as={as} name="Result" className="story-result" data-part="Result">
        <Numbers numbers={numbers} />
        {star && <p className="story-detail">{star.result}</p>}
        {lesson && (
          <>
            <p className="story-label">What I took from it</p>
            <p className="story-lesson">{lesson}</p>
          </>
        )}
        {rest && <p className="story-detail">{rest}</p>}
      </Part>

      <Part as={as} name={star ? "For engineers" : "The full story"} className="story-more">
        {untold.length > 0 && (
          <ul className="story-notes">
            {untold.map((note) => (
              <li key={note.title}>
                <Step>{bare(note.title)}</Step>
                <p>{note.detail}</p>
              </li>
            ))}
          </ul>
        )}
        {dive && (
          <div className="story-dive">
            <Step>{dive.title}</Step>
            {dive.body.map((p) => (
              <p key={p} className="story-detail">
                {p}
              </p>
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
          </div>
        )}
        {engineers}
        {pictures.length > 0 && (
          <div className="story-pictures">
            {pictures.map((p) => (
              <Picture key={p.src} picture={p} sizes="(min-width: 921px) 420px, 100vw" />
            ))}
          </div>
        )}
        <div className="story-foot">{foot}</div>
      </Part>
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
        notes={role.story ? undefined : role.beats?.map(({ label, text }) => ({ title: label, detail: text }))}
        top={
          level === 1
            ? {
                back: (
                  <Link href="/#work" prefetch={false} className="story-back">
                    All work
                  </Link>
                ),
                links: null,
              }
            : undefined
        }
        engineers={
          role.story ? (
            <p className="story-stack">The code is private, so there are no links here.</p>
          ) : (
            <p className="story-stack">{role.description}</p>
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
      number={project.screen.number}
      telling={project.telling}
      lab={project.slug === "metaplay"}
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
