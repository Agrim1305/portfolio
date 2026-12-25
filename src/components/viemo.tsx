import { PanelNav, VoicePanel } from "@/components/viemo-parts";
import { marked } from "@/components/story";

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

/* The internship: the first screen's "Most recent" card grows until it is
   the page, then the story turns sideways, one panel a gesture. Where the
   page doesn't step, the five panels simply follow each other. */
export function Viemo() {
  return (
    <section id="experience" aria-labelledby="experience-title" className="page viemo" data-grow=".hero-recent">
      <div className="viemo-in">
        <div className="viemo-who">
          <h2 id="experience-title">Viemo Capital</h2>
          <p>
            An Adelaide consulting firm that mentors and invests in early-stage startups. I was its AI Software
            Engineering Intern, Aug to Nov 2026.
          </p>
        </div>
        <div className="viemo-panels" data-panels>
          <div role="group" aria-label="What it is" className="viemo-what">
            <VoicePanel />
          </div>
          <div role="group" aria-labelledby="viemo-situation">
            <h3 id="viemo-situation">Situation</h3>
            <p className="viemo-big">
              {marked("Meetings move fast. If an assistant is slow, the talk has moved on.", "the talk has moved on")}
            </p>
            <p className="viemo-small">
              And if it quietly stops taking notes, you only find out afterwards, when it is too late to ask again.
            </p>
          </div>
          <div role="group" aria-labelledby="viemo-task">
            <h3 id="viemo-task">Task</h3>
            <p className="viemo-big">
              {marked("Build one that people could trust in a real meeting.", "trust in a real meeting")}
            </p>
            <p className="viemo-small">
              I started from an open brief and owned it end to end: the voice, the notes, the data behind them, the bugs
              and the running cost.
            </p>
          </div>
          <div role="group" aria-labelledby="viemo-action">
            <h3 id="viemo-action">Action</h3>
            <ol className="viemo-cards">
              {ACTIONS.map(({ title, text }) => (
                <li key={title}>
                  <h4>{title}</h4>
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
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <a href="#story-internship" data-expand="internship" className="pill viemo-open">
              Read the full story
            </a>
          </div>
        </div>
        <PanelNav />
      </div>
    </section>
  );
}
