import { StoryLine, VoicePanel } from "@/components/viemo-parts";
import { marked } from "@/components/story";
import { VIEMO_PATH } from "@/lib/sections";

const ACTIONS = [
  {
    title: "I made it quick enough to talk to",
    text: "It listens, thinks and speaks in one continuous stream, so nobody waits for each part to finish.",
  },
  {
    title: "I found a bug nobody could see",
    text: "The notes froze after about four minutes, with no error. I traced it to answers being cut short, and fixed it.",
  },
  {
    title: "I protected the people in the room",
    text: "It checks that everyone agreed first, and hides their names before the AI sees a word.",
  },
  {
    title: "I measured every change",
    text: "I built a tool that replays whole meetings and scores what the assistant got right.",
  },
];

const RESULTS = [
  { value: "1.9 s", label: "to answer out loud, so it keeps up with the room" },
  { value: "15 of 15", label: "action items caught in test meetings. It was 7 before." },
  { value: "17%", label: "cheaper to run, each time it updates the notes" },
  { value: "31", label: "of my changes merged into the main code" },
];

/* A big line in words of their own, so they can arrive one after another. */
function Big({ text, mark }: { text: string; mark: string }) {
  const [before, after] = text.split(mark);
  const words = (part: string) =>
    part
      .trim()
      .split(" ")
      .filter(Boolean)
      .map((w, i) => (
        <span key={i} className="w">
          {w}{" "}
        </span>
      ));
  return (
    <p className="viemo-big">
      {words(before)}
      <span className="w">
        <mark>{mark}</mark>
        {after}
      </span>
    </p>
  );
}

/* The internship, in a room of its own (see frame/rooms.tsx). Scrolling turns
   its five parts, on one screen (see StoryLine). Under reduced motion they
   simply follow each other. */
export function Viemo() {
  return (
    <div className="viemo-track">
    <section id="experience" aria-labelledby="experience-title" className="page viemo">
      <div className="viemo-in">
        <div className="viemo-who">
          <h2 id="experience-title">Viemo Capital</h2>
          <p>
            An Adelaide consulting firm that mentors and invests in early-stage startups. I was its AI Software
            Engineering Intern, Aug to Nov 2026.
          </p>
        </div>
        <div className="viemo-panels">
          <div role="group" aria-label="What it is" className="viemo-what">
            <VoicePanel />
            <i data-bars aria-hidden />
          </div>
          <div role="group" aria-labelledby="viemo-situation">
            <h3 id="viemo-situation">Situation</h3>
            <Big text="Meetings move fast. If an assistant is slow, the talk has moved on." mark="the talk has moved on" />
            <p className="viemo-small">
              And if it quietly stops taking notes, you only find out afterwards, when it is too late to ask again.
            </p>
            <i data-bars aria-hidden />
          </div>
          <div role="group" aria-labelledby="viemo-task">
            <h3 id="viemo-task">Task</h3>
            <Big text="Build one that people could trust in a real meeting." mark="trust in a real meeting" />
            <p className="viemo-small">
              I started from an open brief and owned it end to end: the voice, the notes, the data behind them, the bugs
              and the running cost.
            </p>
            <i data-bars aria-hidden />
          </div>
          <div role="group" aria-labelledby="viemo-action">
            <h3 id="viemo-action">Action</h3>
            <ol className="viemo-cards">
              {ACTIONS.map(({ title, text }) => (
                <li key={title}>
                  <h4>{title}</h4>
                  <i data-bars aria-hidden />
                  <p>{text}</p>
                </li>
              ))}
            </ol>
          </div>
          <div role="group" aria-labelledby="viemo-result">
            <h3 id="viemo-result">Result</h3>
            <p className="viemo-lead">{marked("It is now in internal use.", "in internal use")}</p>
            <dl className="viemo-results">
              {RESULTS.map(({ value, label }) => (
                <div key={value}>
                  <dt>{label}</dt>
                  <dd>
                    {value}
                    <i data-bars aria-hidden />
                  </dd>
                </div>
              ))}
            </dl>
            <a href={VIEMO_PATH} data-expand="internship" className="pill viemo-open">
              Read the full story
            </a>
          </div>
        </div>
        <StoryLine />
      </div>
    </section>
    </div>
  );
}
