import { projects } from "./projects.ts";

/* Aris's written answers: what he offers on each section, in everyday words.
   They are instant and cost nothing, because no model is asked. A question
   someone types always goes to the real chat instead.

   Every number here must be in the notes for the same section, which
   tests/written-answers.test.ts checks. */

export type Written = {
  q: string;
  a: string;
  /** What the answer is about on the page, as a selector inside the section. */
  point?: string;
};
export type OnSection = {
  /** What he says, once a visit, as he turns to the section. */
  tip?: string;
  simple: string;
  /** The first is the one he offers beside himself. */
  questions: Written[];
};

export const EXPLAIN = "Explain it simply";

const { clicks, next } = projects.find((p) => p.slug === "adelaide-rising-stars")!.growth!;
const [before, now] = [clicks[0], clicks.at(-1)!].map(
  ({ clicks, date }) => `${clicks} in the 28 days to ${date.replace("Oct", "October").replace("Dec", "December")}`,
);

const NUMBER = ".project-number";

export const ON_SECTION: Record<string, OnSection> = {
  work: {
    tip: "Drag it",
    simple: "Every window is one thing he built. The chart in it shows where its number comes from. Step inside for the whole story.",
    questions: [
      {
        q: "What kind of work does he want?",
        a: "Backend, distributed systems and AI engineering, at an early-career level. The first windows are the closest to that.",
      },
    ],
  },
  experience: {
    simple:
      "Picture a meeting. Someone asks what was decided about the launch, and 1.9 seconds later a voice answers out loud. Agrim built that assistant during his internship. It also keeps the notes.",
    questions: [
      {
        q: "Why does 1.9 seconds matter?",
        a: "A long silence feels broken in a conversation. At 1.9 seconds, you ask and it answers before the room moves on.",
        point: ".viemo-wait",
      },
      { q: "Do people use it?", a: "Yes, it is in internal use at Viemo Capital. More than that is private." },
    ],
  },
  "p-decision-guard": {
    tip: "Try typing a task",
    simple:
      "Teams agree on things, write them down, then forget. This app lives inside Jira, the tool where software teams list their work. When a new task goes against an earlier decision, it warns them and shows that decision.",
    questions: [
      {
        q: "What does 8 of 10 mean?",
        a: "It raised 10 warnings on tickets Agrim had not written, and 8 were right. It also misses some: it caught 8 of the 15 real conflicts. He published every miss.",
        point: NUMBER,
      },
      {
        q: "Does AI make the call?",
        a: "No. Plain rules do, so every warning can show the exact line it came from. People trust a warning they can check.",
      },
    ],
  },
  "p-metaplay": {
    tip: "Have a look around, then try to break in",
    simple:
      "It is a shelf for your video games. You look up a game, mark it played, write a review, and see what your friends think.",
    questions: [
      {
        q: "What is 0 of 1,200?",
        a: "Agrim attacked his own sign-in 1,200 times, and none of the attacks got in. He ran them on his own machine, and they only cover the attacks he wrote.",
        point: NUMBER,
      },
      {
        q: "Why does keeping it live matter?",
        a: "The course ended and the project went offline. He came back to it alone, fixed it, and has kept it going through two forced hosting moves.",
      },
      {
        q: "What hole did he find?",
        a: "Send one sign-in twice at the same moment, and both copies got in, 20 times out of 20. He guessed it would happen, wrote the test that proved it, then fixed it. After that it was 0 of 20.",
      },
    ],
  },
  "p-pathfinder": {
    tip: "Watch it find the way",
    simple:
      "It finds a walking route across Adelaide, like the map on your phone. The difference is that he wrote the search himself, and shows you how it compares with an older one on the same streets.",
    questions: [
      {
        q: "77% fewer of what?",
        a: "Street corners. To find a route, a program checks junctions one by one. In the middle case his search checks 77% fewer than the classic one, and still finds the shortest walk.",
        point: NUMBER,
      },
      {
        q: "How do we know it is right?",
        a: "He compared 300 random walks with a library that experts use. Every shortest distance matched.",
      },
    ],
  },
  "p-adelaide-rising-stars": {
    tip: "His first client",
    simple:
      "A tennis academy had no website, so new parents could not find it. He built one, made sure Google could read it, and has tracked the results since.",
    questions: [
      {
        q: "Is 80 clicks a month good?",
        a: `For a local academy that started with no website, yes. Clicks from Google went from ${before} to ${now}.`,
        point: ".client > dl > div:last-child",
      },
      { q: "What did the numbers teach him?", a: next },
    ],
  },
  skills: {
    tip: "Move the sliders",
    simple:
      "Each line is a kind of work he does, starting with the backend. The chart beside it shows the idea, worked out live as you change it.",
    questions: [
      {
        q: "Where can I see his AI work?",
        a: "In three places: the Viemo assistant, Decision Guard and me. We all work from facts we are given.",
        point: ".skills-lines > li:nth-child(3) h3",
      },
    ],
  },
  certs: {
    tip: "Tap a card",
    simple:
      "One is an exam from Microsoft about cloud computing. The others are short practical courses from Deloitte and Datacom.",
    questions: [
      {
        q: "What is Azure Fundamentals?",
        a: "Microsoft's entry exam on cloud computing: what the services do, and how to keep cost and access under control. He passed it in August 2026.",
        point: ".wallet > button:first-child",
      },
    ],
  },
  mentorship: {
    simple:
      "His university paired him with an analyst at Google for fourteen hours of one-on-one mentoring. His mentor, Bart, still guides him in his career today.",
    questions: [
      {
        q: "What is a mock loop?",
        a: "A full practice run of a tech interview: an online test first, then technical, behavioural and HR rounds.",
        point: ".mentor-facts > div:nth-child(2) dt",
      },
    ],
  },
  court: {
    simple:
      "He ran a university tennis club, competed at national level as a junior, and coaches. It is where he learnt to lead people and explain things.",
    questions: [
      {
        q: "What has tennis got to do with software?",
        a: "Leading a club of 100+ members and explaining one idea in a few different ways are both things a team needs.",
        point: ".chapter:nth-child(2) h3",
      },
    ],
  },
  about: {
    simple:
      "He has just finished a Computer Science degree in AI. He wants an early-career software role, takes freelance work, and can start now.",
    questions: [
      {
        q: "When can he start?",
        a: "Now. His degree is done, he has full working rights in Australia, and he is happy to relocate.",
        point: ".about-facts > div:first-child dd",
      },
    ],
  },
  how: {
    simple:
      "It follows a real bug in his own sign-in code: he guessed it was there, proved it, found the cause, fixed it, and made sure it stays fixed.",
    questions: [
      {
        q: "What was the bug, in plain words?",
        a: "A sign-in code is like a ticket: use it, and it is gone. But if a pair of requests came at the same moment, both got in, because each looked at the ticket before the other had torn it up. Now looking and tearing happen together.",
        point: ".how-steps > :nth-child(3) h3",
      },
      {
        q: "How does he use AI?",
        a: "As a helper he checks. He reviews and tests every change himself.",
      },
    ],
  },
  contact: {
    tip: "Say hello",
    simple: "His email is on the page. Press the button beside it to copy it, or press the address to write to him.",
    questions: [
      {
        q: "What should I write?",
        a: "A few lines are enough: what you need, and when you need it. Ask me to start an email, and I will put a draft in front of you.",
        point: ".contact-email",
      },
    ],
  },
};

/* The two on the hero's chat box. */
export const OPENERS: Written[] = [
  {
    q: "I'm hiring",
    a: "Good. Start with Viemo Capital, his internship: a voice assistant that joins live meetings and answers in 1.9 seconds. Then Decision Guard, which he tested blind, publishing every miss. He has full working rights in Australia, can relocate, and is available now.",
  },
  {
    q: "I have a project",
    a: "Good. His first paying client was a tennis academy: a fixed quote, a site live in three weeks, and it has helped win 10+ new clients since. Ask me to start an email to him, with a few words about what you need built.",
  },
];

/* What he offers in a chat opened on the first screen. */
export const GENERAL: Written[] = [
  {
    q: "What's Agrim's strongest project?",
    a: "Start with Decision Guard. It checks Jira tickets against decisions a team already made. On a blind test of 30 tickets, 8 of its 10 alerts were right, and he published every miss.",
  },
  {
    q: "Is he eligible to work in Australia?",
    a: "Yes. Agrim is based in Adelaide with full working rights, he is happy to relocate within Australia, and he is available now.",
  },
  {
    q: "What's he looking for in a role?",
    a: "A graduate software engineering role where AI does real work inside a product people use, on a team with more scale than he has had so far.",
  },
];

/* What he offers inside a story: the questions of its own section, or these
   for the ones that have none. */
const IN_STORY: Record<string, Written[]> = {
  internship: ON_SECTION.experience.questions,
  president: ON_SECTION.court.questions,
  coaching: ON_SECTION.court.questions,
  "pacific-village-explorer": [
    {
      q: "What is the flood map for?",
      a: "A village council deciding where to rebuild can drag the year and see what the sea could cover, up to 2100.",
    },
  ],
  "concurrent-video-player": [
    { q: "How do we know the picture is the same?", a: "He compared 72 frames from the old player and the new one. None of them differed." },
  ],
};
export const storyQuestions = (id: string) => IN_STORY[id] ?? ON_SECTION[`p-${id}`]?.questions ?? GENERAL;
