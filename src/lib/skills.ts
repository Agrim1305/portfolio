/* "What I can do": five lines, in the order of the work I am looking for, each
   with one chart the visitor can move. `field` names it for a recruiter,
   `text` says it plainly, `proof` says it to an engineer. */
export type Skill = {
  field: string;
  name: string;
  text: string;
  proof: string;
  tools: { logo: string; name: string }[];
  /** What the card shows. */
  card: string;
};

export const SKILLS: Skill[] = [
  {
    field: "Backend",
    name: "I build the engine.",
    text: "The part you don’t see: it checks who you are, finds the answer, and is quick about it.",
    proof: "APIs, sign-in, data models, search",
    tools: [
      { logo: "nodejs", name: "Node.js" },
      { logo: "python", name: "Python" },
      { logo: "java", name: "Java" },
      { logo: "express", name: "Express" },
    ],
    card: "Finding one name in a long list",
  },
  {
    field: "Distributed systems",
    name: "I keep it running.",
    text: "When one part breaks, the rest should carry on. I plan for that, and I test it.",
    proof: "Load tests, limits, shared state, safe failure",
    tools: [
      { logo: "postgresql", name: "PostgreSQL" },
      { logo: "neon", name: "Neon" },
      { logo: "vercel", name: "Vercel" },
      { logo: "render", name: "Render" },
    ],
    card: "Hours offline in a year",
  },
  {
    field: "AI engineering",
    name: "I make AI useful.",
    text: "Assistants that work from facts, and say when they don’t know.",
    proof: "Retrieval, tool calling, evaluation",
    tools: [
      { logo: "claude", name: "Claude" },
      { logo: "modelcontextprotocol", name: "MCP" },
      { logo: "deepgram", name: "Deepgram" },
    ],
    card: "Which note answers the question?",
  },
  {
    field: "Testing",
    name: "I check it works.",
    text: "Automatic tests that catch problems before people do.",
    proof: "Unit, end-to-end, load and attack tests",
    tools: [
      { logo: "githubactions", name: "GitHub Actions" },
      { logo: "git", name: "Git" },
      { logo: "lighthouse", name: "Lighthouse" },
    ],
    card: "1,000 random bills, split between friends",
  },
  {
    field: "Front end",
    name: "I build what you see.",
    text: "Enough to take a product all the way to the people who use it.",
    proof: "Fast, accessible, and right on a phone",
    tools: [
      { logo: "react", name: "React" },
      { logo: "nextjs", name: "Next.js" },
      { logo: "typescript", name: "TypeScript" },
      { logo: "tailwind", name: "Tailwind" },
    ],
    card: "How this page loaded, on your device",
  },
];
