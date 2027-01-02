/* Single source of truth for every project on the site.
   The home page cards, the /projects/[slug] case study pages and the chat
   assistant's knowledge base all read from this file, so a fact only ever
   needs changing in one place. Keep every claim here verifiable: if a
   recruiter clicks the source link, the repo should back up what is written. */

export type ProjectLink = { label: string; url: string; accent?: boolean };
/* `proof` links the label to where the number can be checked; its own label
   names that place for a screen reader. */
export type Metric = { value: string; label: string; proof?: { label: string; url: string } };

/* A screenshot or photo, with its real size in pixels. */
export type ProjectMedia =
  | {
      kind: "photo";
      src: string;
      alt: string;
      caption?: string;
      width: number;
      height: number;
      position?: "top" | "center";
    }
  | {
      kind: "browser";
      src: string;
      alt: string;
      url: string;
      href: string;
      width: number;
      height: number;
    };

/* A real capture of the project running, beyond the card's: a page in a
   browser or a terminal, shown whole in the case study. */
/* Rounded-down figures, except the dated clicks, which are exact. */
export type Growth = {
  line: string;
  mark: string;
  /** Clicks from Google Search in the 28 days before each date. */
  clicks: { date: string; day: number; clicks: number }[];
  source: string;
  /** The two beside the picture on the home page, and the four in the story. */
  short: Omit<Metric, "proof">[];
  facts: Omit<Metric, "proof">[];
  next: string;
  /** Four searches, for the Data tab of "Security, AI and data". Dated, so exact. */
  searches: { term: string; shown: number; clicks: number }[];
  searchesSource: string;
};

export type ProjectScreen = { src: string; alt: string; width: number; height: number };

/* A piece of work told as Situation, Task, Action, Result. Case studies and
   the role stories in Experience share the shape and its renderer. */
export type Star = {
  situation: string;
  task: string;
  actions: { title: string; detail: string }[];
  result: string;
  /** Phrases inside result lifted to gold. */
  resultHighlights?: string[];
  learned?: string;
  /** One hard thing, told for an engineer. `code` is copied exactly from the
      public repo, 20 lines at most, and `url` is that file at a pinned commit. */
  deepDive?: {
    title: string;
    body: string[];
    code?: { file: string; lang: string; source: string; url: string };
  };
};

/* The same story in everyday words, told first: a sentence or two for each of
   the four parts, with the Star's own detail one click beneath. */
export type Telling = {
  about: string;
  /** The phrase inside `about` to remember it by. */
  mark: string;
  situation: string;
  task: string;
  /** What an engineer wants to know besides, if there is more to it. */
  situationMore?: string;
  taskMore?: string;
  /** Star actions this page tells in full somewhere else. */
  repeats?: number[];
  /** `action` is the index of the Star action that goes into the detail. */
  steps: { title: string; line: string; action?: number }[];
  /** How it works, left to right. */
  flow?: string[];
};

export type Project = Star & {
  slug: string;
  title: string;
  /** The name where there is no room for the full title. */
  shortTitle?: string;
  telling: Telling;
  /** On the home page: its one line, and the number to remember it by. */
  screen: { line: string; number: Omit<Metric, "proof"> };
  /** What Google shows about a client's site, by date. */
  growth?: Growth;
  /** Short tag shown above the title, e.g. "Live · 2025". */
  status: string;
  period: string;
  role: string;
  /** Marks the two flagship projects. Every card shares one treatment in the
      current design, so nothing reads this at the moment. */
  lead?: boolean;
  oneLiner: string;
  /** Phrase inside oneLiner lifted to bright ink. */
  emphasis: string;
  /** Two or three sentences for the home page card. */
  summary: string;
  metrics?: Metric[];
  stack: string[];
  links: ProjectLink[];
  /** Shown instead of links when there is no public source. */
  privateNote?: string;
  media?: ProjectMedia;
  screens?: ProjectScreen[];
  /** The first three sit in the story; any more follow it as a gallery. */
  gallery?: Extract<ProjectMedia, { kind: "photo" }>[];
};

/* How many end-to-end tests the suite has, each counted once. Most run twice,
   on a desktop screen and on a phone, and still count as one. To count them:
   take the total from `npx playwright test --list`, which lists every test for
   both screens, leave out `screenshots.spec.ts`, which is a tool, and halve it.
   A test parked with `test.fixme` runs nowhere, so it does not count either.
   Aris's card and story, his notes, and What I can do quote it; update it here
   when the suite changes. */
export const E2E_TESTS = 387;

export const projects: Project[] = [
  {
    slug: "portfolio-ai-assistant",
    title: "Aris, the portfolio AI assistant",
    shortTitle: "Aris",
    telling: {
      about:
        "The assistant on this site. It is told to answer only from my notes, and was tested on it.",
      mark: "only from my notes",
      situation: "Recruiters skim. An assistant only helps if it never invents a fact about me.",
      task: "Make every answer trace back to my notes, and keep the key and the budget safe.",
      situationMore: "A public endpoint that calls a paid model is also something people will try to abuse, through cost or through prompt injection.",
      steps: [
        {
          title: "One source of truth",
          line: "It is told to answer from my notes, which are one file, and to say so when the answer is not there.",
          action: 0,
        },
        {
          title: "The key never leaves my server",
          line: "The browser talks to my server, and only my server talks to the model.",
          action: 1,
        },
        {
          title: "It can act, but I check every action",
          line: "It can name a project to open. My code builds the link, never the model.",
          action: 3,
        },
      ],
      flow: ["You ask", "My server checks it", "Claude reads only my notes", "You get a streamed answer"],
    },
    screen: {
      line: "Ask it about me. It is told to say so when something is not in my notes.",
      number: { value: String(E2E_TESTS), label: "automatic checks pass, at computer and phone sizes" },
    },
    status: "Live · June 2026, rebuilt Oct 2026",
    period: "Jun 2026 to Nov 2026",
    role: "Solo build",
    oneLiner:
      "Let recruiters ask my portfolio direct questions and get grounded answers in seconds, with an assistant that is told to answer only from my notes, and was tested on it.",
    emphasis: "told to answer only from my notes",
    summary:
      `An assistant that is told to answer only from my notes, and was tested on it. It sits behind my own rate-limited server route, covered by a ${E2E_TESTS}-test suite.`,
    situation:
      "Recruiters skim. An assistant that answers their questions directly is only worth having if it never invents a date, a number or a claim about me. A public endpoint that calls a paid model is also something people will try to abuse, through cost or through prompt injection.",
    task:
      "A solo build with two requirements I set myself: every answer traces back to my notes, and the API key and the budget stay safe on a public site.",
    actions: [
      {
        title: "Gave the assistant one source of truth.",
        detail:
          "Its only permitted source is my notes, kept in one file, and its instructions tell it to say it does not know instead of inferring. Project facts are generated from the same data file that renders this page, so the site and the assistant cannot drift apart.",
      },
      {
        title: "Kept the model provider behind my own server.",
        detail:
          "The browser never talks to the Claude API. A server route calls it, parses the streamed events, and re-streams the text and the few checked actions, so answers appear as they generate and the key stays on the server.",
      },
      {
        title: "Hardened the endpoint.",
        detail:
          "A per-IP limit of 20 messages every 10 minutes, a 500-character input cap, a six-turn history window with malformed history dropped, and refusal of instructions that try to override the rules.",
      },
      {
        title: "Let the assistant act, without trusting it.",
        detail:
          "Through Claude tool calling, Aris can look a project up, open its case study, show a section of the page, or start an email to me. None of these sends, saves or deletes anything: only the visitor can send the email. The model supplies a name from a fixed list, or a few plain words about what the email is for. The server checks that and builds the rest itself, and the browser checks again. A cap of three tool rounds means one visitor message can never cost more than four API calls.",
      },
      {
        title: "Planned for failure.",
        detail:
          "If the model call fails for any reason, the visitor sees a plain note with my email address instead of a raw error, and their question goes back in the box.",
      },
      {
        title: "Secured and tested the site around it.",
        detail:
          `A Content Security Policy that only lets the page connect to this site, two-year HSTS with preload, and clickjacking protection. A ${E2E_TESTS}-test end-to-end suite runs against the production build at computer and phone sizes. It includes automated WCAG 2.1 AA checks on the home page, every section, two case studies, and the panels and chat while open.`,
      },
    ],
    result:
      "Live on agrimsharma.com. The end-to-end suite passes, including every accessibility check, and the API key has never reached the browser. The worst a successful prompt injection can do is make him write something untrue, move the visitor to another page of my own site, or show them a draft email that only they can send.",
    resultHighlights: ["every accessibility check", "another page of my own site"],
    metrics: [
      {
        value: String(E2E_TESTS),
        label: "end-to-end tests, at computer and phone sizes",
        proof: { label: "e2e folder in the portfolio repo", url: "https://github.com/Agrim1305/portfolio/tree/main/e2e" },
      },
      { value: "20", label: "messages per IP every 10 minutes" },
      { value: "1", label: "source of truth" },
    ],
    deepDive: {
      title: "Why the model never writes a URL",
      body: [
        "Aris can open a case study on your screen. The obvious way to build that is to let the model return a link. Then a visitor can ask it to open any address on the internet, and the only defence is whether the model refuses. Models can be talked into things, so that is the wrong place for the guarantee.",
        "Instead the model can only name a project by its slug. The server looks the slug up in the same data file that builds the site, and writes the URL itself. An unknown slug comes back to the model as an error. The browser then checks again that the address is exactly a listed project page on this site before it opens anything.",
        "The other tools are as narrow. They read a project, show a section of this page, or put up a draft email that only the visitor can send. A cap of three tool rounds bounds the cost of every message. So the worst a successful prompt injection can do is make him write something untrue, move the visitor to another page of my own site, or show them a draft they did not ask for.",
        "A web address he writes in an answer is checked too. It becomes a link only if it is on this site, or is exactly one of my own links already listed here. Any other address shows as plain text.",
      ],
      code: {
        file: "src/lib/aris-tools.ts",
        lang: "ts",
        source: [
          "/* Runs one tool call. The slug must be a listed project's; anything else is",
          "   an error result for the model to read, never an exception. */",
          "export function runTool(name: string, input: unknown): ToolOutcome {",
          "  const slug = (input as { slug?: unknown } | null)?.slug;",
          "  const project = typeof slug === \"string\" ? getProject(slug) : undefined;",
          "  if (!project) return { content: \"Unknown project. Use one of the listed slugs.\", is_error: true };",
          "  if (name === \"get_project\") return { content: projectAsKnowledge(project) };",
          "  if (name === \"open_case_study\") {",
          "    // Built here from the site's own data, never from the model's text.",
          "    const action = { action: \"open\" as const, url: caseStudyPath(project.slug) };",
          "    return { content: JSON.stringify(action), action };",
          "  }",
          "  return { content: \"Unknown tool.\", is_error: true };",
          "}",
        ].join("\n"),
        url: "https://github.com/Agrim1305/portfolio/blob/8212a810174ac60e342f568c39195f42b720df1b/src/lib/aris-tools.ts#L53-L66",
      },
    },
    stack: ["Next.js", "TypeScript", "Tailwind", "Claude API", "Vercel"],
    links: [
      { label: "Source", url: "https://github.com/Agrim1305/portfolio" },
    ],
  },
  {
    slug: "decision-guard",
    title: "Decision Guard",
    telling: {
      about:
        "Software teams plan their work in an app called Jira, and forget what they agreed. Type a task and my real engine checks it, here in your browser.",
      mark: "my real engine checks it, here in your browser",
      situation: "Teams write decisions down, then forget them. AI coding agents never saw them at all.",
      task: "Build it alone, with two rules: every alert explains itself, and it stays quiet when it is not sure.",
      situationMore: "So a ticket or an agent's plan can quietly undo something the team already settled.",
      steps: [
        {
          title: "One engine, three places",
          line: "People see it in Jira, ask it through Rovo, and coding agents check it before they edit.",
          action: 0,
        },
        {
          title: "Rules decide, not a model",
          line: "So every alert can show the exact line it came from.",
          action: 1,
        },
        {
          title: "Tested on tickets I did not write",
          line: "I ran 30 blind tickets once and published every miss.",
          action: 2,
        },
      ],
      flow: ["A new Jira ticket", "Search finds the closest decisions", "Four rules run in order", "An alert, with its evidence"],
    },
    screen: {
      line: "I wrote a rule engine that spots when new work breaks an old decision.",
      number: { value: "8 of 10", label: "of its warnings were right, on 30 tickets I did not write" },
    },
    status: "Atlassian Codegeist 2026 entry",
    period: "Dec 2026",
    role: "Solo build",
    oneLiner:
      "Checks Jira tickets and AI coding agents' plans against the decisions a team has already made, and says which decision, who made it, and which rule fired.",
    emphasis: "the decisions a team has already made",
    summary:
      "An Atlassian Forge app that catches work that goes against a team decision before it becomes code. On a blind test of 30 tickets, 8 of its 10 alerts were right.",
    situation:
      "Teams write their decisions down in Confluence, then forget them. AI coding agents never saw them in the first place. So a ticket or an agent's plan can quietly undo something the team already settled.",
    task:
      "A solo entry in Atlassian's Codegeist 2026 hackathon. I set two rules: every alert must explain itself, and the app must stay quiet when it is not sure.",
    actions: [
      {
        title: "One engine, three places to use it.",
        detail:
          "A Jira panel for people, a Rovo agent for questions, and an MCP server that coding agents call before they edit. All three share the same matcher.",
      },
      {
        title: "Let rules decide, not a language model.",
        detail:
          "BM25 search finds the closest decisions, then explicit rules decide in order: a rejected option proposed again, a move away from the chosen option, a broken \"must not\", or a settled question reopened.",
      },
      {
        title: "Tested it on tickets I did not write.",
        detail:
          "A separate AI wrote 30 blind tickets from the decision pages alone. I ran them once, published every miss, and did not tune the rules to them.",
      },
      {
        title: "Kept restricted decisions restricted.",
        detail:
          "The app only asks for read access to Jira and Confluence. It checks what each viewer can open, and if they cannot open the decision it says only that a restricted decision may apply, with no title, owner or evidence.",
      },
      {
        title: "Used it on itself.",
        detail:
          "While I was building the app's index page, its own check flagged that the page would list decisions some viewers cannot open. That was a real gap. I changed the plan and added a test.",
      },
    ],
    result:
      "Submitted to Codegeist 2026 in December 2026. On the blind set, 8 of 10 alerts were right and it caught 8 of 15 real conflicts. For all 15 real conflicts, the right decision was in the top three search results. Most misses came from wording the rules did not recognise. 139 unit tests run in CI, including one that checks the README's figures against the evaluation files.",
    resultHighlights: ["8 of 10 alerts were right"],
    metrics: [
      {
        value: "8 of 10",
        label: "blind-test alerts correct",
        proof: {
          label: "evaluation in the Decision Guard repo",
          url: "https://github.com/Agrim1305/decision-guard/blob/main/docs/EVALUATION.md",
        },
      },
      { value: "8 of 15", label: "real conflicts caught" },
      {
        value: "139",
        label: "unit tests in CI",
        proof: { label: "test folder in the Decision Guard repo", url: "https://github.com/Agrim1305/decision-guard/tree/main/test" },
      },
      { value: "3", label: "surfaces: Jira, Rovo, MCP" },
    ],
    learned:
      "I chose fewer alerts, so people trust them. An alert people learn to ignore is worse than one that misses a few cases, so I put precision first and published the recall.",
    deepDive: {
      title: "Why a language model never decides",
      body: [
        "The obvious build is to ask a model whether a ticket conflicts with a decision. It would catch more paraphrases. It would also give a different answer on a different day, and it could not show why.",
        "So the engine retrieves the closest decisions and runs explicit rules in a fixed order. Every alert names the rule that fired, the words that matched and the line in the decision it came from. The cost is recall: a conflict worded in a way the rules do not recognise gets through.",
      ],
      code: {
        file: "src/matcher/engine.js",
        lang: "js",
        source: [
          "    // 1. Proposes a rejected option.",
          "    for (const r of p.rejected) {",
          "      const m = hits(r.anchors, t.set);",
          "      if (m.length < needed(r.anchors.length)) continue;",
          "      // The option must be named by something more specific than the decision's topic.",
          "      // (Holdout run 1, H20: \"transcription\" alone matched \"Google Speech-to-Text\".)",
          "      if (!m.some((x) => !p.topic.has(x))) continue;",
          "      if (polarityOf(r.anchors, t) !== 'toward') continue;",
          "      if (!topicOK(p, t, m, r.anchors)) continue;",
          "      if (outOfScope) return { cls: 'RELATED', rule: 'rejected-option-out-of-scope', matched: m, option: r };",
          "      return { cls: canAlert ? 'CONTRADICTS' : 'RELATED', rule: canAlert ? 'rejected-option' : 'under-review', matched: m, option: r };",
          "    }",
        ].join("\n"),
        url: "https://github.com/Agrim1305/decision-guard/blob/652e6b0122b7abc6b4135c3f4fdf4c4759565944/src/matcher/engine.js#L108-L119",
      },
    },
    stack: ["Atlassian Forge", "JavaScript", "MCP", "Rovo", "Confluence", "Jira"],
    links: [
      { label: "Source", url: "https://github.com/Agrim1305/decision-guard" },
      { label: "Watch the demo", url: "https://youtu.be/cWsFVzMR4FQ", accent: true },
    ],
    media: {
      kind: "photo",
      src: "/images/projects/decision-guard/index-dark.webp",
      alt: "Decision Guard index page in Jira's dark mode: 2 decisions need your attention, with counts of 12 decisions, 2 under pressure, 5 alerts in 30 days and 3 of 4 reviewed, above the two challenged decisions and what reviewers said",
      width: 1250,
      height: 739,
    },
    screens: [
      {
        src: "/images/projects/decision-guard/panel-review.webp",
        alt: "Decision Guard's panel on a Jira ticket: Goes against a team decision, naming DEC-12 Mobile app framework, its owner and date, the matched word Flutter, the rejected option as evidence and what to verify",
        width: 765,
        height: 618,
      },
    ],
  },
  {
    slug: "concurrent-video-player",
    title: "Concurrent Video Player",
    shortTitle: "Video Player",
    telling: {
      about:
        "The old player did everything one step at a time. Mine splits the work across the whole computer, and the picture stays exactly the same.",
      mark: "the picture stays exactly the same",
      situation: "Every frame was decoded, processed and shown on one thread.",
      task: "Use many threads without changing a single pixel, and keep seeking correct.",
      situationMore: "The course supplied the player, with a chain of effects to run on every frame.",
      taskMore: "Individual coursework. Frames finish out of order, and playback and seeking still have to be right. AI-assisted, with every change reviewed and tested.",
      steps: [
        {
          title: "Many workers, one decoder",
          line: "One thread reads the video. A pool of workers does the heavy part.",
          action: 0,
        },
        {
          title: "Seeking never shows a stale frame",
          line: "Every jump gets a new number, and late frames with an old number are dropped.",
          action: 2,
        },
        {
          title: "Found why frames went missing",
          line: "The workers were starving the thread that draws. I fixed the priorities, and made the clock shift when a frame is late.",
          action: 3,
        },
      ],
      flow: ["One decoder", "A pool of workers", "A clock keeps them in order", "Your screen"],
    },
    screen: {
      line: "A video player that shares out its work, so it runs faster.",
      number: { value: "3.7x", label: "faster in the course's own test, on 8 cores" },
    },
    status: "Java · 2026",
    period: "Oct 2026",
    role: "Individual coursework, Cloud and Concurrent Programming",
    oneLiner:
      "Made a single-threaded Java video player 3.7 times faster in the course's own test, on 8 cores, by redesigning it as a decoder thread feeding a worker pool.",
    emphasis: "3.7 times faster",
    summary:
      "A single-threaded video player re-engineered to process frames across a worker pool. 3.7x in the course's own test, on 8 cores. 38 of 38 features passed in the course's automatic tests, and a frame-dropping bug was traced to thread starvation.",
    situation:
      "The course supplied a single-threaded video player. Every frame was decoded, run through its chain of effects and shown on one thread.",
    task:
      "Individual coursework. Re-engineer the player to process frames on several threads without changing a single pixel of the output, and keep seeking and playback correct while frames finish out of order. AI-assisted, with every change reviewed and tested.",
    actions: [
      {
        title: "Split decoding from processing.",
        detail:
          "One decoder thread feeds a pool of workers, with a CompletableFuture per frame.",
      },
      {
        title: "Added back-pressure.",
        detail:
          "Bounded queues stop the decoder running ahead of the workers and filling memory.",
      },
      {
        title: "Made seeking safe.",
        detail:
          "Every seek gets a new epoch number. Frames tagged with an old epoch are discarded when they arrive, so a late frame from before the seek can never be shown.",
      },
      {
        title: "Traced dropped frames to thread starvation.",
        detail:
          "The player dropped frames under heavy load. The cause was the render thread being starved by the workers, followed by catch-up bursts. I gave the workers a lower priority, and primed the buffer before playback starts. The supplied player already had a clock, and I made it shift when a frame is late.",
      },
      {
        title: "Proved the output did not change.",
        detail:
          "A test checks that four threads and one thread give identical pixels.",
      },
      {
        title: "Added subtitles in the follow-up assignment.",
        detail:
          "They are made by a speech-to-text server I wrote in Java with Spring Boot. It remembers videos it has already heard, even after the file is renamed, so playing one again used no more speech-to-text time. It passed 15 of 16 automatic checks. The miss: a short clip cut from a known video is transcribed again.",
      },
    ],
    result:
      "3.7 times the speed of the supplied player in the course's own test, on 8 cores: 13.8 frames a second against 3.7, with a chain of 80 effects. It used 7.19 of the 8 cores, missed no frames in any of the five runs, and kept real-time speed with up to 40 effects. 38 of 38 features passed in the course's automatic tests.",
    resultHighlights: ["3.7 times the speed of the supplied player", "missed no frames in any of the five runs"],
    metrics: [
      { value: "3.7x", label: "faster in the course's own test, on 8 cores" },
      { value: "38 of 38", label: "features passed in the course's automatic tests" },
      { value: "7.19 of 8", label: "cores used" },
      { value: "0", label: "frames missed in the test" },
    ],
    learned:
      "Making it fast was the easy half. The hard half was proving it still did exactly the same thing.",
    deepDive: {
      title: "When the render thread starves",
      body: [
        "The player dropped frames under heavy load. The workers were doing their job. The thread that puts frames on screen was not getting a turn.",
        "When the render thread did run, it found a queue of late frames and tried to catch up in a burst, which made playback stutter and dropped more frames.",
        "Three changes fixed it. The workers run at a lower priority than the render thread. The supplied player already had a clock that decides when each frame is due, and I made it shift when a frame is late, so that frame is shown and not dropped. And the buffer is primed before playback starts.",
      ],
    },
    stack: ["Java", "JavaFX", "Maven", "java.util.concurrent"],
    links: [],
    privateNote: "University coursework, so the source is private. Test output on request",
  },
  {
    slug: "metaplay",
    title: "MetaPlay",
    telling: {
      about:
        "It is a game library with friends and reviews. Five of us built it for a course, then it went offline. I went back alone, and my version first went live in June 2026. The hardest part to get right was sign-in, so try to break it.",
      mark: "first went live in June 2026",
      situation: "A five-person university project. A year later it was offline and the sign-in was broken.",
      task: "Nobody asked me to. I decided it should be live, so getting it there was mine alone.",
      situationMore: "It is one place to discover games, build a collection and review them, backed by real game data instead of a static list.",
      taskMore: "In the team I owned the front-end to back-end integration, the authentication layer and the database schema.",
      repeats: [4, 7],
      steps: [
        {
          title: "Took it to production alone",
          line: "The course was over and the project was offline. I fixed it and put it live.",
          action: 2,
        },
        {
          title: "Kept it alive",
          line: "Two hosts forced a move. The second meant changing every query to a new database.",
          action: 3,
        },
        {
          title: "Built passkey sign-in, then attacked it",
          line: "My own attack tests found a real bug, and I fixed it.",
          action: 6,
        },
      ],
      flow: ["Live game data", "My server", "PostgreSQL", "Your shelf"],
    },
    screen: {
      line: "I brought a dead university project back, and kept it alive.",
      number: { value: "0 of 1,200", label: "simulated passkey attacks got through" },
    },
    status: "Live · Built 2025, deployed 2026",
    period: "Mar 2025 to Jun 2025, deployed to production Jun 2026",
    role: "Front-end to back-end integration, auth and schema in a team of five",
    lead: true,
    oneLiner:
      "Took a finished five-person team assignment to a live product on my own, and kept it running through two forced hosting moves.",
    emphasis: "a live product on my own",
    summary:
      "A team assignment I took to production alone a year after the course ended. It first went live in June 2026, now with passkey sign-in I built and attacked myself.",
    situation:
      "MetaPlay started as a five-person university project: one place to discover games, build a collection and review them, backed by real game data instead of a static seed list. When the course ended, so did everyone's involvement. A year later it was not deployed anywhere, and the sign-in and deployment configuration no longer worked.",
    task:
      "In the team I owned the front-end to back-end integration, the authentication layer and the database schema. Afterwards, nobody asked me to do anything. I decided the project should be live, which made getting it there, and keeping it there, mine alone.",
    actions: [
      {
        title: "Built authentication with three levels of access.",
        detail:
          "Username and password login with bcrypt-hashed passwords, plus Google sign-in through Passport. Two stored roles, admin and user, and guest access when signed out.",
      },
      {
        title: "Designed the nine-table relational schema.",
        detail:
          "It sits behind collections, reviews, friends and groups, and has since grown to 12 tables.",
      },
      {
        title: "Took it to production on my own.",
        detail:
          "I traced the broken OAuth and deployment configuration, wired the app to live RAWG game data, and deployed it in June 2026.",
      },
      {
        title: "Kept it alive through two forced hosting moves.",
        detail:
          "From Railway to Render with Aiven MySQL when the Railway trial ended, then to Neon PostgreSQL when Aiven's free tier started powering the database off. The second move meant converting the schema and every query from MySQL to PostgreSQL.",
      },
      {
        title: "Hardened access to protected pages.",
        detail:
          "A check normalises every URL before the static file server sees it, so encoded or re-cased paths can no longer slip past the guards.",
      },
      {
        title: "Redesigned it and removed a framework.",
        detail:
          "The team build used Vue 2 on the profile and reviews pages. My redesign replaced it with vanilla JavaScript and added five endpoints: trending games, game screenshots, friends on a game, your stats and the friend activity feed.",
      },
      {
        title: "Added passkeys, then attacked them.",
        detail:
          "Sign-in now works with a passkey. A software authenticator runs replay, phishing, cloned-device and other attacks against the real server. A race test found a real bug: two requests at once could turn one sign-in into two sessions. Each challenge is now used up in a single database step.",
      },
      {
        title: "Found what makes sign-in slow.",
        detail:
          "In a local copy of the production path, 98% of sign-in time was 8 database round trips made one after another. Moving the database next to the app takes the slowest step from 0.65 seconds to 0.017. That is a lab test of a planned move: the database has not moved yet. Faster code could not have done it.",
      },
    ],
    result:
      "First went live in June 2026. It has collections, reviews, friends, groups and an admin dashboard. The app now has 53 API routes, its schema has grown from the 9 tables I designed to 12, and it has come through three hosting setups and one full database migration. In local benchmarks, none of 1,200 simulated passkey attacks got in.",
    resultHighlights: ["First went live in June 2026", "none of 1,200 simulated passkey attacks got in"],
    metrics: [
      { value: "Live", label: "publicly deployed" },
      {
        value: "0 of 1,200",
        label: "simulated passkey attacks accepted",
        proof: {
          label: "benchmark results in the MetaPlay repo",
          url: "https://github.com/Agrim1305/Metaplay/blob/main/docs/passkeys/results.md",
        },
      },
      {
        value: "53",
        label: "API routes",
        proof: { label: "routes folder and app.js in the MetaPlay repo", url: "https://github.com/Agrim1305/Metaplay" },
      },
      { value: "3", label: "hosting setups" },
    ],
    learned:
      "Most of what broke was old configuration. Nobody had looked at it since the demo.",
    deepDive: {
      title: "A guard you could walk around",
      body: [
        "Protected pages were guarded by checking the path of each request. The static file server was more forgiving than the guard: an encoded or re-cased version of the same path still resolved to the same file. So a request could miss the guard and still be served the page.",
        "The fix was not a longer list of patterns. Before the static file server is allowed to serve anything, the path is decoded, normalised and lowercased the same way the server itself resolves it. If the result is a protected page, the request goes to the guarded route. An encoded or re-cased path can no longer reach the raw file.",
      ],
      code: {
        file: "app.js",
        lang: "js",
        source: [
          "// STATIC \"PUBLIC\" FOLDER (CSS, JS, images, etc.)",
          "// Served before session/auth middleware so static assets skip that work.",
          "// Guarded pages (protectedRoutes above) are skipped so their ensureAuth/",
          "// ensureAdmin routes handle them. The path is decoded, normalized and",
          "// lowercased like serve-static resolves it, so /pages/%64ashboard.html or",
          "// /pages/DASHBOARD.html can't reach the raw file either.",
          "const serveStatic = express.static(path.resolve(__dirname, 'public'));",
          "app.use((req, res, next) => {",
          "  try {",
          "    const file = path.posix.normalize(decodeURIComponent(req.path)).toLowerCase();",
          "    if (file in protectedRoutes) return next();",
          "  } catch (err) {",
          "    // Malformed escape: leave it to serve-static, as before.",
          "  }",
          "  return serveStatic(req, res, next);",
          "});",
        ].join("\n"),
        url: "https://github.com/Agrim1305/Metaplay/blob/c0adf1fa841e1a4c4168dd886380706bd8dbba61/app.js#L63-L78",
      },
    },
    stack: ["Node.js", "Express", "Vanilla JavaScript", "PostgreSQL", "Passport.js", "WebAuthn", "RAWG API"],
    links: [
      { label: "Source", url: "https://github.com/Agrim1305/Metaplay" },
      {
        label: "Live demo",
        url: "https://metaplay-g2q7.onrender.com/",
        accent: true,
      },
    ],
    media: {
      kind: "browser",
      src: "/images/projects/metaplay/landing.webp",
      width: 2000,
      height: 1250,
      alt: "MetaPlay landing page: the headline Your whole game life, on one shelf, with Start your shelf and Continue with Google buttons beside a grid of game covers.",
      url: "metaplay-g2q7.onrender.com",
      href: "https://metaplay-g2q7.onrender.com/",
    },
  },
  {
    slug: "pacific-village-explorer",
    title: "Pacific Village Explorer",
    telling: {
      about:
        "A council deciding where to rebuild cannot see its own coast in twenty years. This map lets them drag the year and look.",
      mark: "lets them drag the year and look",
      situation: "A council deciding where to rebuild cannot see its own coastline in twenty years.",
      task: "Own the AI engine, and help decide what to build and what to cut.",
      situationMore: "The digital twin platforms that answer that are typically far more expensive and need technical staff villages do not have. We had one weekend at the University of Sydney, 110 teams in the field, and a team of three from three universities who met on day one.",
      repeats: [2],
      steps: [
        {
          title: "Simple beat impressive",
          line: "We chose a plain 2D map over a 3D one, because the real limit was usability.",
          action: 0,
        },
        {
          title: "Built the AI engine",
          line: "It gave advice for one village and one place at risk, not generic climate tips.",
          action: 1,
        },
        {
          title: "Then cut it",
          line: "The demo was stronger without it, so we left it out.",
          action: 3,
        },
      ],
      flow: ["Open the island", "Drag the year", "See what floods", "Plan around it"],
    },
    screen: {
      line: "Shows a village what the sea could cover, year by year, to 2100.",
      number: { value: "Top 12", label: "of 75 submissions, built in one weekend" },
    },
    status: "Top 12 finalist · 2026 Humanitarian Innovation Hackathon",
    period: "July 2026, one weekend",
    role: "Led the AI recommendation engine in a three-person team",
    lead: true,
    oneLiner:
      "Reached the top 12 of 75 submissions at the 2026 Humanitarian Innovation Hackathon by building, in one weekend, a climate planner that shows a Pacific village council its own coastline out to 2100.",
    emphasis: "the top 12 of 75 submissions",
    summary:
      "A flood map a village council can use without technical staff. Top 12 of 75 submissions, built in one weekend by a team formed on day one.",
    situation:
      "A village council deciding where to rebuild after a flood, where to move a school, or how to farm ground turning saline has no way to see its own coastline in twenty years. The digital twin platforms that answer that are typically far more expensive and need technical staff villages do not have. We had one weekend at the University of Sydney, 110 teams in the field, and a team of three from three universities who met on day one.",
    task:
      "I owned the AI recommendation engine for the village view. With the team, I also shared the calls that decided whether we would have a working demo at all: what to build, and what to cut.",
    actions: [
      {
        title: "Chose a 2D map over a 3D digital twin.",
        detail:
          "In 2022, mobile internet reached 86% of people in the Pacific Islands but only 27% used it (GSMA), so the real constraint is usability, not connectivity. A coordinator opens the island map (Christmas Island, Kiribati, in our demo), drags a timeline from 2026 to 2100, and sees which ground floods, with planning layers for future development, housing, farmland and adaptation.",
      },
      {
        title: "Built the recommendation engine.",
        detail:
          "Each prompt sends the Claude API the village's name, country, region, population, setting and main threats, and the threatened asset's type, name, description, cultural significance, elevation and flood status in the chosen year. Guardrails keep the advice practical for a small council instead of generic climate advice.",
      },
      {
        title: "Built a fallback for when there is no API access.",
        detail:
          "A fixed set of adaptation options for each type of asset, so the village view could still recommend something offline.",
      },
      {
        title: "Cut the village view, and my own engine with it.",
        detail:
          "The research and design for tracking houses, wells, farms and sacred sites one by one were done. We cut it to keep the demo solid inside one weekend. Richer context (budget, available labour, IPCC AR6 and SPREP climate data) was scoped as the next step, not built.",
      },
    ],
    result:
      "One of 12 Grand Finalists from 75 submissions (110 teams), and the only Adelaide University student to reach the final. The demo showed a planning tool a council can use without technical staff, designed to cost an estimated $500 or less per village. That figure is our estimate for remote setup, not a measured cost. We never ran a pilot. My engine was not in the demo, and I would make the same cut again.",
    resultHighlights: ["One of 12 Grand Finalists", "the only Adelaide University student to reach the final"],
    metrics: [
      {
        value: "Top 12",
        label: "of 75 submissions",
        proof: { label: "list of the 12 finalist teams", url: "https://hack-eng.sydney.edu.au/" },
      },
      { value: "1 weekend", label: "idea to demo" },
      { value: "<$500", label: "estimated per village" },
      { value: "2026→2100", label: "timeline modelled" },
    ],
    learned:
      "Appropriate technology beats impressive technology. And scope is a decision: cutting the village view is what let us ship a demo that worked inside one weekend.",
    deepDive: {
      title: "What the engine sends",
      body: [
        "Generic climate advice is useless to a council of a few people with no budget line for consultants. The engine does not ask the model a general question. Every request carries the village's profile and the one asset under threat, including its cultural significance and whether it is under water in the year the coordinator picked.",
        "If the API cannot be reached, the engine falls back to a fixed set of adaptation options for that type of asset, so the view still gives an answer offline.",
      ],
      code: {
        file: "api/adaptations.js",
        lang: "js",
        source: [
          "  const prompt = `You are a Pacific Islands climate adaptation expert helping a specific village plan for climate change impacts.",
          "",
          "VILLAGE CONTEXT:",
          "- Name: ${village.name}",
          "- Country: ${village.country}",
          "- Region: ${village.region}",
          "- Population: ${village.population}",
          "- Setting: ${village.description}",
          "- Main threats: ${village.mainThreats.join(', ')}",
          "",
          "THREATENED ASSET:",
          "- Type: ${asset.type}",
          "- Name: ${asset.name}",
          "- Description: ${asset.description}",
          "- Cultural significance: ${asset.culturalSignificance}",
          "- Elevation: ${asset.elevationM}m",
          "- Status in ${year}: ${threat}",
        ].join("\n"),
        url: "https://github.com/reeyansh404/Pacific-Village-Explorer/blob/48e29fb05b1d5934814eb7635cc18caabdd133be/api/adaptations.js#L18-L34",
      },
    },
    stack: ["React", "Vite", "Tailwind", "Leaflet (village view, not in the demo)", "Claude API (village view, not in the demo)", "Vercel"],
    links: [
      {
        label: "Source",
        url: "https://github.com/reeyansh404/Pacific-Village-Explorer",
      },
      {
        label: "Finalist announcement",
        url: "https://hack-eng.sydney.edu.au/",
        accent: true,
      },
    ],
    media: {
      kind: "photo",
      src: "/images/projects/pacific-village-explorer/map-2055.webp",
      alt: "Pacific Village Explorer: flooding vulnerability on Christmas Island, Kiribati at 2055, with the sea level timeline and climate planning layers",
      caption: "Christmas Island, Kiribati at 2055",
      width: 2000,
      height: 1250,
      position: "top",
    },
    screens: [
      {
        src: "/images/projects/pacific-village-explorer/adaptation-methods.webp",
        alt: "Pacific Village Explorer at 2055 with the Adaptation Methods layer open: Mangrove Planting, Deep-Rooted Plants and Stilted Foundations listed beside the Christmas Island flooding map",
        width: 2000,
        height: 1250,
      },
    ],
    gallery: [
      {
        kind: "photo",
        src: "/pacific-team.jpg",
        alt: "Agrim Sharma with his two teammates at the Humanitarian Innovation Hackathon",
        caption: "The team",
        width: 1600,
        height: 850,
        position: "center",
      },
      {
        kind: "photo",
        src: "/pacific-build.jpg",
        alt: "Whiteboarding the app architecture during the hackathon",
        caption: "Whiteboarding the build",
        width: 1350,
        height: 1800,
        position: "center",
      },
      {
        kind: "photo",
        src: "/pacific-work.jpg",
        alt: "The three-university team building during the hackathon weekend",
        caption: "Building over one weekend",
        width: 1600,
        height: 904,
        position: "center",
      },
      {
        kind: "photo",
        src: "/images/projects/08-hackathon-awards-team.webp",
        alt: "Agrim and teammates holding finalist certificates",
        caption: "Finalists at the 2026 Humanitarian Innovation Hackathon awards",
        width: 1500,
        height: 2000,
      },
      {
        kind: "photo",
        src: "/images/projects/10-hackathon-sofa-organiser.webp",
        alt: "Agrim, a teammate and an organiser on a sofa",
        caption: "With the team and an organiser",
        width: 2000,
        height: 1499,
      },
      {
        kind: "photo",
        src: "/images/projects/16-hackathon-group.webp",
        alt: "Agrim with other hackathon participants",
        caption: "At the awards night",
        width: 750,
        height: 500,
      },
      {
        kind: "photo",
        src: "/images/projects/17-hackathon-all-teams.webp",
        alt: "Group photo of all hackathon participants",
        caption: "All teams at the awards ceremony",
        width: 1000,
        height: 500,
      },
    ],
  },
  {
    slug: "pathfinder",
    title: "Pathfinder",
    telling: {
      about:
        "Two searches look for the shortest walk on the real streets of Adelaide. One looks everywhere. The other aims for the finish, so it does far less work.",
      mark: "aims for the finish, so it does far less work",
      situation: "The shortest route is not always the cheapest one, and a basic search ignores that.",
      task: "Find out how much better each algorithm is, and why.",
      situationMore: "On terrain where moving uphill costs more, a route with fewer steps can be the expensive one.",
      taskMore: "It started as a university AI assignment: implement the searches. I extended it on my own to answer the question the assignment left open.",
      repeats: [2, 3],
      steps: [
        {
          title: "Written from scratch",
          line: "Three search algorithms in Python, with no libraries.",
          action: 0,
        },
        {
          title: "Taken to a real city",
          line: "It runs on 7,539 real street junctions, and you can race them yourself.",
          action: 4,
        },
        {
          title: "Checked against an expert library",
          line: "300 random walks compared with NetworkX. Every shortest distance matched.",
          action: 5,
        },
      ],
      flow: ["Real streets", "Every step has a cost", "A* checks the promising ones first", "The cheapest route"],
    },
    screen: {
      line: "I wrote the search behind a map app, from scratch.",
      number: { value: "77%", label: "fewer junctions checked than Dijkstra, in the middle case" },
    },
    status: "Live demo · 2026",
    period: "Mar 2026 to Nov 2026",
    role:
      "Solo. Started as a university AI assignment, then extended to Adelaide's real walking network.",
    oneLiner:
      "Finds walking routes across Adelaide's city centre and shows why the algorithm matters: A* checks a median of 77% fewer junctions than Dijkstra and finds the same shortest distance.",
    emphasis: "77% fewer junctions than Dijkstra",
    summary:
      "BFS, Dijkstra and A* built from scratch, then run on the real streets of Adelaide's CBD: 7,539 junctions, with a median A* search of 0.13 ms.",
    situation:
      "Shortest is not the same as cheapest. On terrain where moving uphill costs more, a route with fewer steps can be the expensive one, and a search that ignores cost will happily pick it.",
    task:
      "This started as a university AI assignment: implement the searches. I extended it on my own to answer the question the assignment left open, how much better is each algorithm and why, with benchmarks, tests and a demo anyone can run in a browser.",
    actions: [
      {
        title: "Implemented BFS, Dijkstra (Uniform Cost Search) and A* from scratch.",
        detail:
          "Python, no external dependencies. Each cell has an elevation and some are blocked. A move costs 1 plus any climb.",
      },
      {
        title: "Used the right data structures.",
        detail:
          "Dijkstra and A* share a binary heap priority queue, so each push and pop is O(log n), with an insertion counter that breaks ties and keeps the order stable. A hash-set closed list makes the already-expanded check O(1).",
      },
      {
        title: "Replaced path copying with parent pointers.",
        detail:
          "An earlier version copied the whole partial path into every queue entry, which costs O(path length) memory per entry. Each node now stores the single node it came from and the route is rebuilt once at the goal: O(V) overall, identical output.",
      },
      {
        title: "Kept A* optimal.",
        detail:
          "Every step costs at least 1, so the Manhattan heuristic never overestimates the remaining cost. Euclidean distance is provided as well.",
      },
      {
        title: "Took it to a real map.",
        detail:
          "The demo opens on Adelaide's walking network from OpenStreetMap: 7,539 junctions and 11,602 segments. You pick two places and watch all three searches race.",
      },
      {
        title: "Checked the answers against an independent library.",
        detail:
          "All three searches are compared with NetworkX on 300 random walks. Dijkstra and A* match the shortest distance exactly. 20 Python tests, and a check that the browser version matches the Python, run in CI on every push.",
      },
    ],
    result:
      "On Adelaide's streets, A* checks a median of 77% fewer junctions than Dijkstra and answers in a median of 0.13 ms, with 99% of walks under 1.2 ms on one core. On the original demo map, A* finds the best route expanding 59% fewer nodes than Dijkstra, while BFS walks over the hill for 35% more effort.",
    resultHighlights: ["77% fewer junctions than Dijkstra", "median of 0.13 ms", "59% fewer nodes"],
    metrics: [
      { value: "77%", label: "fewer junctions than Dijkstra, median" },
      {
        value: "0.13 ms",
        label: "median A* search",
        proof: { label: "BENCHMARKS.md in the Pathfinder repo", url: "https://github.com/Agrim1305/Pathfinder/blob/main/BENCHMARKS.md" },
      },
      { value: "300", label: "walks whose distances match NetworkX" },
      {
        value: "20",
        label: "Python tests in CI",
        proof: { label: "Actions tab of the Pathfinder repo", url: "https://github.com/Agrim1305/Pathfinder/actions" },
      },
    ],
    deepDive: {
      title: "One pointer per node, and why A* stays optimal",
      body: [
        "My first version stored the whole path so far in every queue entry. It was easy to write and it costs O(path length) memory per entry. Each node now stores only the node it came from, and the route is rebuilt once at the goal. Memory is O(V) overall and the output is identical, which the tests check.",
        "A* is only worth using if it still finds the cheapest route. It does here because every move costs at least 1, and the Manhattan distance is the smallest number of moves left. The heuristic can never be more than the true remaining cost, so A* never skips the best route.",
        "The real map broke that rule once. Street lengths were measured on exact points while the estimate used rounded ones, so the estimate could be up to 0.7 m too high, and some routes came back up to 0.4 m too long. Both now use the same points, and a test covers it.",
      ],
      code: {
        file: "pathfinder.py",
        lang: "python",
        source: [
          "def reconstruct_path(came_from: dict, end: Position) -> Path:",
          "    \"\"\"",
          "    Rebuild the path by walking back from the goal to the start.",
          "",
          "    Each node only stores the node it came from, so we don't have to copy",
          "    the whole path into every queue entry (much less memory on big maps).",
          "    \"\"\"",
          "    path = [end]",
          "    while came_from[path[-1]] is not None:",
          "        path.append(came_from[path[-1]])",
          "    path.reverse()",
          "    return path",
        ].join("\n"),
        url: "https://github.com/Agrim1305/Pathfinder/blob/f17b742f8896b2db0623e835601c1eca859e8b5d/pathfinder.py#L149-L160",
      },
    },
    stack: ["Python", "JavaScript", "GitHub Actions"],
    links: [
      { label: "Source", url: "https://github.com/Agrim1305/Pathfinder" },
      { label: "Live demo", url: "https://agrim1305.github.io/Pathfinder/", accent: true },
    ],
    media: {
      kind: "browser",
      src: "/images/projects/pathfinder/adelaide.webp",
      alt: "Pathfinder on a 3D map of Adelaide's city centre in the dark theme: the A* route in blue from the River Torrens to Gouger St, the longer BFS route in orange, and a panel showing A* checked 314 junctions to Dijkstra's 2,979 for the same 20 min walk",
      width: 2000,
      height: 1250,
      url: "agrim1305.github.io/Pathfinder",
      href: "https://agrim1305.github.io/Pathfinder/",
    },
    screens: [
      {
        src: "/images/projects/pathfinder/routes.webp",
        alt: "The demo map: both routes take 26 steps, but the BFS route in orange goes over the hill for an effort of 35, while the lowest-effort A* route in blue goes around it for 26",
        width: 979,
        height: 1146,
      },
      {
        src: "/images/projects/pathfinder/explored.webp",
        alt: "The choice map searched twice: Dijkstra expands 75 nodes, including cells on the hill, while A* with the Manhattan heuristic finds the same shortest distance expanding 41",
        width: 1289,
        height: 742,
      },
    ],
  },
  {
    slug: "adelaide-rising-stars",
    title: "Adelaide Rising Stars",
    telling: {
      about:
        "My first paying client had 100+ players and no website. I built theirs in about three weeks, it went live in September 2026, and clicks from Google more than quadrupled.",
      mark: "clicks from Google more than quadrupled",
      situation: "They had 100+ players but no website. Most of their advertising was a WhatsApp group.",
      task: "Do all of it, on a fixed quote: scope, design, build and launch.",
      situationMore: "The owners wanted a professional online presence that brings in new players, without taking on software they would have to run themselves.",
      steps: [
        {
          title: "Left out the wrong feature",
          line: "We decided together to leave out online booking, because it could have overfilled their squads.",
          action: 0,
        },
        {
          title: "Made it theirs to run",
          line: "The owners can change squads, coaches and camps themselves in an editor.",
          action: 2,
        },
        {
          title: "Made it easy to find",
          line: "I set up its pages, Search Console and Google profile, then fixed what Google flagged. Clicks from Google more than quadrupled in about 10 weeks.",
          action: 4,
        },
      ],
      flow: ["A parent searches", "They find a squad", "They send an enquiry", "The owners get it straight away"],
    },
    screen: {
      line: "My first client: I scoped it, designed it, built it and launched it.",
      number: { value: "10+", label: "new clients since the site went live" },
    },
    growth: {
      line: "Clicks from Google Search more than quadrupled in about 10 weeks.",
      mark: "more than quadrupled",
      clicks: [
        { date: "10 Oct", day: 0, clicks: 20 },
        { date: "26 Oct", day: 16, clicks: 30 },
        { date: "3 Nov", day: 24, clicks: 40 },
        { date: "21 Nov", day: 42, clicks: 50 },
        { date: "4 Dec", day: 55, clicks: 60 },
        { date: "22 Dec", day: 73, clicks: 83 },
      ],
      source: "Clicks in the 28 days before each date. Google Search Console, checked 24 December 2026.",
      short: [
        { value: "4x", label: "the clicks from Google, in about 10 weeks" },
        { value: "80+", label: "clicks a month now, up from 20" },
      ],
      facts: [
        { value: "3,600+", label: "times the site has appeared in Google results since mid-September" },
        { value: "220+", label: "visits from Google search, more than from any other source" },
        { value: "10+", label: "new clients the site has helped win" },
        { value: "270+", label: "views of their Google profile in November" },
      ],
      next: "Most people still find the academy by searching for the head coach by name. So the next job is reaching parents who search for tennis coaching in Adelaide and have never heard of him.",
      searches: [
        { term: "adelaide tennis coaching", shown: 111, clicks: 0 },
        { term: "tennis coaching adelaide", shown: 63, clicks: 0 },
        { term: "private tennis coaching adelaide", shown: 53, clicks: 0 },
        { term: "the head coach's name", shown: 51, clicks: 13 },
      ],
      searchesSource: "Google Search Console, 25 November to 22 December 2026.",
    },
    status: "Live · Freelance, 2026",
    period: "Aug 2026 to Dec 2026",
    role: "Sole developer, from quote to delivery",
    oneLiner:
      "Took a 100+ player tennis academy from no website to 80+ Google Search clicks a month and 10+ new clients, with a site built in about three weeks, and live in September 2026.",
    emphasis: "80+ Google Search clicks a month and 10+ new clients",
    summary:
      "My first paid client. A fixed quote, and a site built in about three weeks and live in September 2026. It now brings a 100+ player academy 80+ Google Search clicks a month and has helped win 10+ new clients.",
    situation:
      "A tennis academy coaching 100+ players was advertising mostly through a WhatsApp group. The owners wanted a professional online presence that brings in new players, without taking on software they would have to run themselves.",
    task:
      "I was the sole developer on a fixed quote, responsible for everything from scoping and price to design, build and launch.",
    actions: [
      {
        title: "Left out self-service booking.",
        detail:
          "Open booking could have overfilled squads that were already near capacity, so we decided together on an enquiry-only site. The coaches stay in control of who joins. We settled this before any code.",
      },
      {
        title: "Ran the design with the owners over several rounds.",
        detail:
          "From a dark direction to the light theme they chose, built from the navy and lime of their existing posters.",
      },
      {
        title: "Built it so the owners can change it themselves.",
        detail:
          "A static Nuxt site. Squads, coaches, mentors, results and partners live in Nuxt Content collections, so adding a coach is a data change, not a code change. The owners can change squads, coaches and camps themselves in an editor. It is safe to use: I published a deliberately broken entry to a preview, and the checks stopped it before it could go live.",
      },
      {
        title: "Made enquiries reach the owners straight away.",
        detail:
          "Netlify Forms sends each enquiry to them as it arrives.",
      },
      {
        title: "Set it up to be found.",
        detail:
          "On-page SEO, a sitemap and robots file, Search Console and a Google Business Profile.",
      },
    ],
    result:
      "Built in about three weeks on the fixed quote, and live in September 2026. It has brought in 30 enquiries since launch. It scores 100 for SEO and 100 for accessibility in Lighthouse (home page on a phone, tested 1 January 2027). As of December 2026 it brings in 80+ Google Search clicks a month, the Google Business Profile has 10+ reviews, and it has helped win 10+ new clients.",
    resultHighlights: ["80+ Google Search clicks a month", "10+ new clients"],
    metrics: [
      { value: "10+", label: "new clients since the site went live" },
      { value: "4x", label: "the clicks from Google Search in about 10 weeks, now 80+ a month" },
      { value: "30", label: "enquiries since launch in September 2026" },
      { value: "10+", label: "Google reviews" },
    ],
    learned:
      "Scoping is engineering. What we decided together to leave out mattered as much as what I built.",
    deepDive: {
      title: "How the owners change the site themselves",
      body: [
        "The owners did not want software to run. So nothing about the academy is written into a page. Squads, coaches, mentors and results are entries in content collections, and each page is built from them.",
        "Adding a coach is one new entry in an editor. The page, the order and the layout follow from the data.",
      ],
    },
    stack: ["Nuxt", "Tailwind", "Nuxt Content", "Netlify Forms"],
    links: [{ label: "Live site", url: "https://arstennisacademy.com.au", accent: true }],
    media: {
      kind: "browser",
      src: "/images/projects/adelaide-rising-stars/home.webp",
      width: 2000,
      height: 1250,
      alt: "Adelaide Rising Stars home page: a night-time squad photo on court, with the headline Where Stars Are Made and Enquire about a squad and See session times buttons across its foot.",
      url: "arstennisacademy.com.au",
      href: "https://arstennisacademy.com.au",
    },
    screens: [
      {
        src: "/images/projects/adelaide-rising-stars/squads.webp",
        alt: "Adelaide Rising Stars squads page: the Squads and Session Times heading, a note that places are limited and grouped by level, and three squad photos",
        width: 2000,
        height: 1250,
      },
    ],
  },
];

export function getProject(slug: string) {
  return projects.find((p) => p.slug === slug);
}

/* The path of a project's case study page. */
export function caseStudyPath(slug: string) {
  return `/projects/${slug}`;
}

/* The slug behind a case study URL, or undefined unless the URL is exactly a
   listed project's page on `origin`. The chat uses this before it opens
   anything, so no other address can ever be navigated to. */
export function slugFromCaseStudyUrl(url: unknown, origin: string) {
  if (typeof url !== "string") return undefined;
  let parsed: URL;
  try {
    parsed = new URL(url, origin);
  } catch {
    return undefined;
  }
  if (parsed.origin !== origin) return undefined;
  return projects.find((p) => parsed.href === origin + caseStudyPath(p.slug))?.slug;
}

/* Plain-text rendering of a Star for the chat assistant. */
/* Every part carries the name of what it belongs to: they say "the app" and
   "the summary", and Aris once told one project's story as another's. */
export function starAsKnowledge(s: Star, name: string): string[] {
  const lines = [
    `Situation (${name}): ${s.situation}`,
    "",
    `Task (${name}): ${s.task}`,
    "",
    `Actions (${name}): ${s.actions.map((a, i) => `${i + 1}. ${a.title} ${a.detail}`).join(" ")}`,
    "",
    `Result (${name}): ${s.result}`,
  ];
  if (s.deepDive) lines.push("", `Deep dive (${name}), ${s.deepDive.title}: ${s.deepDive.body.join(" ")}`);
  if (s.learned) lines.push("", `What he learned (${name}): ${s.learned}`);
  return lines;
}

/* Plain-text rendering of one project for the chat assistant. */
export function projectAsKnowledge(p: Project): string {
  return [
    `### ${p.title}`,
    "",
    `Status: ${p.status}. Period: ${p.period}. Role: ${p.role}.`,
    `Stack: ${p.stack.join(", ")}.`,
    ...p.links.map((l) => `${l.label}: ${l.url}`),
    ...(p.privateNote ? [`Source: ${p.privateNote}.`] : []),
    `Case study page: https://agrimsharma.com/projects/${p.slug}`,
    "",
    `Summary (${p.title}): ${p.oneLiner}`,
    "",
    ...starAsKnowledge(p, p.title),
  ].join("\n");
}

/* Every project, for the chat assistant's knowledge base. */
export function projectsAsKnowledge(): string {
  return projects.map(projectAsKnowledge).join("\n\n");
}
