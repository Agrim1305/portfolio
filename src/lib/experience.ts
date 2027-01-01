/* Single source of truth for the roles in Experience. The role list, each
   role's story panel and (through the knowledge base) the chat assistant
   all read from this file. */

import { starAsKnowledge, type Metric, type Star, type Telling } from "./projects.ts";
import {
  COACHING_PHOTO_CONSENT,
  awardPhoto,
  clubPhotos,
  coachingPhoto,
  mergerStory,
  type Photo,
} from "./stories.ts";

export type Role = {
  /** Used in the story's address, #story-<id>. */
  id: string;
  role: string;
  org: string;
  /** The name of its story, where that is not the organisation. */
  title?: string;
  /** A shorter organisation for the role list, where the full one runs long. */
  listOrg?: string;
  dates: string;
  description: string;
  stats: Metric[];
  photos: Photo[];
  /** Told in beats instead of the description. */
  beats?: typeof mergerStory;
  /** Told as Situation, Task, Action, Result instead of the description. */
  story?: Star;
  /** The story in everyday words, told first. */
  telling?: Telling;
};

export const roles: Role[] = [
  {
    id: "internship",
    role: "AI Software Engineering Intern",
    org: "Viemo Capital",
    dates: "Aug 2026 to Nov 2026",
    description:
      "I was one of four interns who built a real-time voice assistant for live meetings on the Claude API, now in internal use. I built most of the speech-to-text, the AI summaries, the name hiding and the test tool.",
    stats: [
      { value: "5 of 5", label: "action items caught, up from 2, in a scripted 6-minute test meeting" },
      { value: "17%", label: "lower cost per summary update, compared with resending the whole transcript, in one test meeting" },
      { value: "31", label: "merged pull requests" },
      { value: "1.9 s", label: "team result: the median from the written question to the spoken reply" },
    ],
    photos: [],
    telling: {
      about:
        "Viemo Capital is an Adelaide consulting firm that mentors and invests in early-stage startups. I was one of four interns who built its assistant, which sits in on meetings, answers out loud and keeps the notes.",
      mark: "keeps the notes",
      situation: "In a meeting, nobody waits for a slow answer. And a note taker that quietly stops is worse than none.",
      task: "My part was most of the speech-to-text, the AI summaries, the name hiding and the test tool.",
      steps: [
        {
          title: "Turned speech into text, live",
          line: "I built most of this part. It streams as people talk, and reconnects by itself.",
          action: 0,
        },
        {
          title: "Fixed a bug nobody could see",
          line: "The notes froze after about four minutes. Nothing crashed, so nobody knew.",
          action: 1,
        },
        {
          title: "Measured every change",
          line: "I built a tool that replays whole meetings and scores the result.",
          action: 6,
        },
      ],
      flow: ["Someone asks", "Speech becomes text", "Claude answers from the meeting", "It answers out loud"],
    },
    story: {
      situation:
        "An assistant that listens to a live meeting has to do four hard things at once. It has to answer out loud fast enough to feel like conversation. It must not mistake its own voice for a question. Its summaries have to keep working as the meeting gets longer. And it is handling people's private conversations, so nothing can be processed or sent without their say.",
      task:
        "We worked to an open brief from the founder. I built most of the speech-to-text, the AI summaries, the name hiding and the test tool, and I designed the first data model.",
      actions: [
        {
          title: "Built most of the real-time speech-to-text.",
          detail:
            "Deepgram speech-to-text streams into the Claude API over WebSockets, and reconnects by itself if the connection drops. As a team we reached a median of 1.9 seconds from the written question to the spoken reply.",
        },
        {
          title: "Fixed the silent bug that froze every summary after about four minutes.",
          detail:
            "Replies were being cut off at the 1,500-token output cap. Size budgets and a stop-reason check fixed it. I then used the Python test tool I built, which replays scripted meetings, to prove the fix.",
        },
        {
          title: "Kept the model's input bounded as meetings grow.",
          detail:
            "Incremental summarisation sends only a size-capped previous summary and the new transcript. Each summary update costs 17% less and runs 23% faster, compared with resending the whole transcript, in one test meeting, at equal accuracy.",
        },
        {
          title: "Gave the model context, not tools.",
          detail:
            "The assistant works from live meeting text, recent summaries, and drafts that a person approves. No action is ever sent without human approval.",
        },
        {
          title: "Mapped the data flows, and hid people's names.",
          detail:
            "I mapped where voice data travels so it could be kept in-region for data residency requirements. The team's consent check blocks AI requests until every participant has agreed to overseas processing. I built the name hiding: attendee names are pseudonymised in the browser before the model sees them, in a TypeScript layer covered by 25 unit tests.",
        },
        {
          title: "Designed the first data model.",
          detail:
            "I designed the first data model: seven kinds of record, with consent kept as a history that is never overwritten. The company adopted it into its shared data model. Each transcript line is saved as it is finalised, so a crash does not lose the lines already saved.",
        },
        {
          title: "Measured instead of guessing.",
          detail:
            "My test tool plays scripted meetings in synthetic voices and scores accuracy, latency and cost, so every change was measured before release. Across 20 spoken tests the assistant never mistook its own speech for a user's question.",
        },
      ],
      result:
        "The assistant is in internal use. My fix took the summaries from 2 of 5 to 5 of 5 action items, in a scripted 6-minute test meeting. Over the placement I shipped 31 merged pull requests to a team codebase of about 22,500 lines, in TypeScript and React.",
      resultHighlights: ["2 of 5 to 5 of 5", "31 merged pull requests"],
      learned:
        "A silent failure is worse than a loud one. Nothing crashed when the summaries froze, so a short test looked fine. What matters is counting what comes out.",
      deepDive: {
        title: "The summary that froze at four minutes",
        body: [
          "The summary of a meeting stopped updating after about four minutes. Nothing crashed. It simply stopped changing, so in a short test everything looked fine.",
          "The cause was the model's replies being cut off at the 1,500-token output cap. The fix was size budgets and a check on the stop reason of every reply, so a cut-off is caught instead of ignored.",
          "To prove it, I used the test tool I built in Python. It replays scripted meetings and counts what comes out: which action items and decisions the summary caught. In a scripted 6-minute meeting that went from 2 of 5 action items to 5 of 5.",
        ],
      },
    },
  },
  {
    id: "president",
    role: "President",
    org: "Adelaide University Tennis Club",
    title: "One tennis club",
    dates: "Jul 2024 to Mar 2026",
    description:
      "Turned a dormant club into Club of the Year 2025, growing active membership from about 10 to 100+ in 18 months and lifting regular participation by 75%, by recruiting and leading an 8-person committee, merging with the UniSA club and securing $7,000+ in grants. I also ran the competitive program end to end: the club's entries in the University Tennis League, UniSport Nationals and the SA Challenge, internal tournaments, and a regular calendar of social tennis. I co-authored the merged club's constitution and designed its new logo.",
    stats: [
      { value: "10 to 100+", label: "active members in 18 months" },
      { value: "2 to 1", label: "clubs merged" },
      { value: "$7,000+", label: "in grants, from four applications" },
      { value: "8", label: "committee members recruited and led" },
      { value: "75%", label: "more regular participation" },
      { value: "2025", label: "Club of the Year" },
    ],
    photos: [awardPhoto, ...clubPhotos],
    beats: mergerStory,
    telling: {
      about: "Two clubs, two committees and two coaches became one.",
      mark: "became one",
      situation: "Adelaide and UniSA were merging, so our two tennis clubs had to merge too.",
      task: "Run our side of it, and keep both committees, both coaches and the University on side.",
      steps: [
        {
          title: "Found the common ground",
          line: "I worked out what each committee wanted, then led the merged constitution until both sides were happy to sign.",
        },
        {
          title: "Kept both coaches",
          line: "They ran separate businesses, each loyal to a different club. We agreed a three-month trial together before locking anything in.",
        },
        {
          title: "Did the handover myself",
          line: "Facilities, nets, fencing, spare rackets and the full asset register, with member feedback all the way through.",
        },
      ],
    },
  },
  {
    id: "coaching",
    role: "Tennis Coach and Assistant Head Coach",
    org: "Tea Tree Gully Tennis Club · Adelaide Rising Stars Tennis Academy",
    listOrg: "Tea Tree Gully · Adelaide Rising Stars",
    title: "Coaching",
    dates: "Mar 2024 to Present",
    description:
      "I coach 10+ sessions a week at Tea Tree Gully Tennis Club for more than fifty clients, from juniors to adults, one-on-one and in groups. I coach for both the club and the academy, which run side by side at Tea Tree Gully, with private players from beginner to performance level. I run junior and performance squads of up to thirty players in a two-hour block, setting the drill plan and directing assistant coaches across four courts. It has made me good at explaining the same idea a few different ways until it clicks, and at keeping a big group moving on one plan.",
    stats: [
      { value: "50+", label: "clients" },
      { value: "10+", label: "sessions a week" },
      { value: "30", label: "players in the largest squads" },
      { value: "4", label: "courts run at once" },
    ],
    photos: COACHING_PHOTO_CONSENT ? [coachingPhoto] : [],
    telling: {
      about: "Explaining one idea a few different ways until it clicks.",
      mark: "until it clicks",
      situation: "Squads of up to thirty players, on four courts, in a two-hour block.",
      task: "Keep a big group moving on one plan, and get every player better.",
      steps: [
        {
          title: "Set the plan",
          line: "I set the drills and direct the assistant coaches across four courts.",
        },
        {
          title: "Explain it again, differently",
          line: "When an idea does not land, I find another way to say it.",
        },
        {
          title: "Coach one-on-one",
          line: "Private players too, from beginner to performance level.",
        },
      ],
    },
  },
  {
    id: "retail",
    role: "Retail Assistant",
    org: "IGA Supermarkets",
    dates: "Feb 2024 to Oct 2024",
    description:
      "Part-time customer service across two stores while studying full-time. Busy retail floor, steady standards, and a lot of practice juggling work and study at the same time.",
    stats: [
      { value: "2", label: "stores" },
      { value: "Part-time", label: "alongside full-time study" },
    ],
    photos: [],
  },
];

/* Plain-text rendering of one role for the chat assistant. */
function roleAsKnowledge(r: Role): string {
  const lines = [
    `### ${r.role}, ${r.org} (${r.dates})`,
    "",
    r.description,
    "",
    `Numbers: ${r.stats.map((s) => `${s.value} ${s.label}`).join("; ")}.`,
  ];
  if (r.beats) lines.push("", ...r.beats.map((b) => `${b.label}: ${b.text}`));
  if (r.story) lines.push("", ...starAsKnowledge(r.story, r.org));
  return lines.join("\n");
}

/* Every role, for the chat assistant's knowledge base. */
export function experienceAsKnowledge(): string {
  return roles.map(roleAsKnowledge).join("\n\n");
}
