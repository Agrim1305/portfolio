import { projects } from "./projects.ts";

/* The home page's sections, in page order: the one list behind the page, the
   top bar, the phone menu, the page-change cover and the "next" button. */
export type Section = {
  id: string;
  /** Its name on the "next" button of the section before it. */
  label: string;
  /** Which name in the top bar it lights up. */
  nav?: string;
  /** Opened from the wall of work, not scrolled to (see frame/rooms.tsx). */
  room?: true;
  background: string;
  ink: string;
};

const LEAD_PROJECTS = [
  { slug: "decision-guard", background: "#f7f8f9", ink: "#101a30" },
  { slug: "metaplay", background: "#1d0d14", ink: "#f2f4f8" },
  { slug: "pathfinder", background: "#0f1b2d", ink: "#f2f4f8" },
  { slug: "adelaide-rising-stars", background: "#12316f", ink: "#f2f4f8" },
];

const bySlug = (slug: string) => projects.find((p) => p.slug === slug)!;
export const leadProjects = LEAD_PROJECTS.map(({ slug }) => bySlug(slug));
export const moreProjects = ["portfolio-ai-assistant", "pacific-village-explorer", "concurrent-video-player"].map(bySlug);

export const sections: Section[] = [
  { id: "top", label: "Start", background: "#0b0c0f", ink: "#f4f4f6" },
  { id: "work", label: "Work", nav: "work", background: "#0b0c0f", ink: "#f4f4f6" },
  { id: "experience", label: "Viemo Capital", nav: "experience", room: true, background: "#0b0c0f", ink: "#f4f4f6" },
  ...LEAD_PROJECTS.map(({ slug, background, ink }, i) => ({
    id: `p-${slug}`,
    label: leadProjects[i].title,
    nav: "work",
    room: true as const,
    background,
    ink,
  })),
  { id: "skills", label: "What I can do", nav: "skills", background: "#0b0c0f", ink: "#f4f4f6" },
  { id: "certs", label: "Certifications", nav: "skills", background: "#0b0c0f", ink: "#f4f4f6" },
  { id: "mentorship", label: "Mentorship", nav: "about", background: "#0b0c0f", ink: "#f4f4f6" },
  { id: "court", label: "Tennis", nav: "about", background: "#0b0c0f", ink: "#f4f4f6" },
  { id: "about", label: "About me", nav: "about", background: "#0b0c0f", ink: "#f4f4f6" },
  { id: "how", label: "How I work", nav: "about", background: "#0b0c0f", ink: "#f4f4f6" },
  { id: "contact", label: "Contact", nav: "contact", background: "#ff7d39", ink: "#0b0e12" },
];

/* The five names in the top bar and the phone menu. `id` is the address. */
export const navLinks = [
  { id: "experience", label: "Experience" },
  { id: "work", label: "Work" },
  { id: "skills", label: "Skills" },
  { id: "about", label: "About" },
  { id: "contact", label: "Contact" },
];

/* The internship's own page, as the projects have theirs. */
export const VIEMO_PATH = "/experience/viemo-capital";

/* The rooms, in the order the wall shows them. */
export const rooms = sections.filter((s) => s.room);

/* Addresses from before the redesign, on LinkedIn, resumes and in search
   results. They keep landing where their content went. */
const MOVED: Record<string, string> = {
  projects: "work",
  more: "work",
  checks: "p-metaplay",
  leadership: "court",
  "story-president": "court",
  "story-coaching": "court",
  google: "mentorship",
};

/* The roles whose story opens at an address of its own. */
export const ROLE_STORY = /^#story-(internship|president|coaching)$/;

/* The section an address points at, or undefined for one we don't know. */
export function sectionFor(hash: string): Section | undefined {
  const id = hash.replace(/^#/, "");
  const target = MOVED[id] ?? (id.startsWith("story-") ? "experience" : id);
  return sections.find((s) => s.id === target);
}
