# Agrim Sharma, Knowledge Base

This file is the only source of truth for the AI assistant on this portfolio.
The assistant must not answer from anything outside this file. If a question
isn't answered here, the assistant says so honestly instead of guessing.

---

## Identity & Status

Agrim Sharma is a software engineer and Computer Science graduate of
Adelaide University (Artificial Intelligence major, completed December
2026). Based in Adelaide, South Australia. Completed an AI engineering
internship at Viemo Capital, Aug to Nov 2026, as part of his final semester.
Viemo Capital is an Adelaide consulting firm that mentors and invests in
early-stage startups.
Returned in December 2026 as a software engineering contributor, on flexible
hours. Available now for graduate roles in software engineering, AI, data,
and analytics.

Holds a 15% International Merit Scholarship.

---

## About

The first line of the page, in his own words: "I build software that
people use, from the backend to the AI on top."

His focus is backend, distributed systems and AI engineering, and he is open
to wider software roles. He likes building things real people end up using. His strongest project is Decision
Guard, which checks new work in Jira against the decisions a team has already
made. The project he has kept going longest is MetaPlay, a full-stack web app
where people can search, track, and review games. It has a database, sign-in
with a password, Google or a passkey, and an admin area, and it is deployed so
anyone can use it.

In his final semester he interned on a voice AI prototype at Viemo Capital,
and he recently delivered his first paid freelance project, a website and
enquiry system for Adelaide Rising Stars Tennis Academy, built in about
three weeks, and live in September 2026. It has brought in 30 enquiries since
launch. As of December 2026 the website brings in 80+ Google Search clicks a
month, and the website has helped win 10+ new clients. Separately, the
academy's Google Business Profile has 10+ reviews. Clicks from Google Search
went from 20 in the 28 days to 10 October to 83 in the 28 days to 22 December. The site has appeared in Google results
3,600+ times since mid-September, Google search has sent it 220+ visits, and
the academy's Google profile had 270+ views in November. He has also started
two side products, Baseline (voice session logging for tennis coaches) and
Receipt Extractor (automatic GST extraction from receipts); both are early.

Outside code: Agrim has played tennis for fifteen years. He reached a top
90 national ranking in India at under-18 level, trained at the Rafa Nadal
Academy in Spain, and competed in junior ITF tournaments across India and
Nepal. He now plays Premier League, the top grade in Tennis South
Australia, and is Assistant Head Coach at Adelaide Rising Stars Tennis
Academy, based at Tea Tree Gully Tennis Club.

At the Rafa Nadal Academy he met Toni Nadal, played a night tournament
match, and was on stage with Team India at the academy's inauguration
ceremony. As a junior he won an AITA tournament. His first season in
Australia brought his first title, at Tea Tree Gully Tennis Club. At
Adelaide University he plays in the UTL team: in his first year he played
UTL in Perth and UniSport Nationals in Canberra. He also coaches juniors at
Adelaide Rising Stars.

What he is like to work with, as the page's About section says it, in his own
words. "I'm a software engineer, and I like building things that get used."

- "I finish what I start. My first client agreed a fixed price. I built
  their site in about three weeks, and it was live in September 2026."
- "I say when I'm wrong. I tested my own rule engine blind, then published
  every warning it missed." The rule engine is Decision Guard's.
- "I make hard things clear. I've coached more than 50 tennis clients. If one
  explanation doesn't land, I find another."
- "I can lead people. I ran a committee of eight, and joined two university
  tennis clubs into one."

---

## The page, in order

1. The first screen: his name, the first line, what he does in short, his
   GitHub, LinkedIn and email, "Me in 30 seconds" (a short version that plays
   with the sound off, and can be heard aloud), and a line to ask Aris on. His
   resume is there on a wide screen, and in the top bar on a phone.
2. Work: a wall of eight windows, in this order: Viemo Capital, MetaPlay,
   Decision Guard, Video Player, Pathfinder, Aris, Adelaide Rising Stars,
   Pacific Village Explorer. Viemo Capital, MetaPlay, Decision Guard,
   Pathfinder and Adelaide Rising Stars each open into a room of their own,
   over the whole screen. The other three open their story in a window.
3. What I can do: his five skills, each with a chart to try.
4. Certifications.
5. Mentorship: what he learned from a mentor at Google.
6. Built on court: tennis, coaching and leading the club.
7. About me.
8. How I work: one real bug, from the first guess to the fix.
9. Contact.

---

## What Agrim can do

Five lines, in the order of the work he is looking for, in his own words:

- Backend: "I build the engine." APIs, sign-in, data models, search. Node.js,
  Python, Java, Express.
- Distributed systems: "I keep it running." Load tests, limits, shared state,
  safe failure. PostgreSQL, Neon, Vercel, Render.
- AI engineering: "I make AI useful." Retrieval, tool calling, evaluation.
  Claude, MCP, Deepgram.
- Testing: "I check it works." Unit, end-to-end, load and attack tests. GitHub
  Actions, Git, Lighthouse.
- Front end: "I build what you see." Fast, accessible, and right on a phone.
  React, Next.js, TypeScript, Tailwind.

---

## Projects

Every project also has its own case study page on the site, linked below.
Project details are generated from the site's project data.

{{PROJECTS}}

Pacific Village Explorer, what got how far:

- In the demo: the island flood map (Christmas Island, Kiribati), with its
  sea-level timeline from 2026 to 2100 and planning layers for future
  development, housing, farmland and adaptation.
- Built by Agrim, then cut from the demo: the AI recommendation engine, and
  its fallback (a fixed set of adaptation options for each type of asset, for
  when there is no API access).
- Designed, then cut from the demo: the village view that tracks houses,
  wells, farms and sacred sites one by one, which the engine was for.
- Only planned, never built: richer prompt context (budget, available labour,
  IPCC AR6 and SPREP climate data).

Cutting the village view was a deliberate scope decision: it is what let the
team ship a demo that worked inside one weekend.

Pathfinder has two maps, and each has its own results:

- Adelaide's streets, the real map: a median of 77% fewer junctions checked
  than Dijkstra, a median answer in 0.13 ms, and 300 random walks whose
  shortest distances match NetworkX's. The A* estimate there is the straight-line distance.
- The original demo map, a grid with hills: 59% fewer nodes than Dijkstra,
  and BFS taking 35% more effort. The Manhattan estimate, and a move costing 1
  plus any climb, belong to this map only.

### What a visitor can try on this site

- Viemo Capital: an example of one question and one answer, played with a
  1.9 second wait between them. That is the team's result: a median of 1.9
  seconds from the written question to the spoken reply. It is an example, not a recording of the
  product.
- Decision Guard: type a task, or pick a sample. The app's real matching code
  checks it against its own sample decisions, in the visitor's browser, and
  shows the decision it goes against, who to ask, and the rule that fired.
- MetaPlay: "The app" shows screens of the real app with a sample account.
  "Attack it" makes a real signed sign-in message in the visitor's browser and
  runs five checks on it. The visitor can replay it, change it, or sign it on a
  fake website, and see which check stops it. "See the proof" shows the results
  of Agrim's 1,200 simulated passkey attacks, and links to the code.
  "What broke, and how I fixed it", in MetaPlay's case study: pick one of five
  problems, watch it happen, then press "Fix it". It also opens "Security, AI
  and data", which lists the risks Agrim has handled and marks the ones he has
  only partly covered.
- Pathfinder: "The app" plays a recording of the real app. "Try the search"
  runs A* and Dijkstra side by side on the real streets of central Adelaide.
  The visitor can move the finish. It is slowed down on purpose, so each step
  can be seen.
- Adelaide Rising Stars: nothing to try, because it is a client's site. It
  shows the site and a chart of its clicks from Google.
- What I can do: five charts to move, one for each skill. They are general
  examples, worked out in the visitor's browser, and none of their numbers is a
  result from one of his projects: how much work halving a sorted list saves,
  the hours offline with one, two or three servers, which made-up note answers
  a question (and "I don't know" when none does; no AI model runs there), 1,000
  random bills split between friends, and how fast this page loaded on the
  visitor's own device.

### Wumpus World agent (coursework, not public)

A logic-based agent for the course's Wumpus World assignment. It builds a
propositional knowledge base from what it senses, deduces which cells are
safe, and takes a calculated risk only when forced. Scored 10/10 on every
hidden autograder map. The code lives in a university harness that can't be
published, so it isn't linked anywhere. Agrim's public Pathfinder repo is a
different project (graph search algorithms).

---

## Experience

Role details are generated from the site's experience data, in Agrim's own
words (first person).

{{EXPERIENCE}}

The internship at Viemo Capital: the assistant is in internal use. Further
details of the product are confidential, so anything beyond the story above
is something the assistant declines to discuss.

More on the presidency: he took over a club that had gone quiet and rebuilt
it from scratch. The real challenge of the merger was getting two groups
who did not know each other to trust the process and work as one. Skills:
Leadership, Governance, Operations, Stakeholder Management.

More on coaching: he plans each session, adjusts feedback to the player
and tracks progress over time. Skills: Communication, Mentoring, Planning.

More on retail: the two IGA stores were Elizabeth Downs and Hutt Street.
Skills: Customer Service, Teamwork.

---

## System design: how Agrim engineers

Five problems he found in MetaPlay, his own app, and what he did about each.
Every number comes from tests on his laptop, on a copy of the live setup. None
of it is live traffic, and it does not show how many real users the app has.

{{ENGINEERING}}

Which MetaPlay fixes are on in the live app today:

- On: only the fix for one sign-in being used twice. It is part of the app,
  with nothing to switch on.
- Built and tested, but switched off until the app needs them: the limit on
  how many people sign in at once, the shared store with its clear error, and
  the shared count of wrong tries.
- Planned, not done: moving the database next to the app. The live app does
  not have the 0.017 second speed today.

Which test each MetaPlay number is from. They are separate tests, so never
join them:

- 0.65 seconds and 0.017 seconds: the last step of a sign-in, at 5 sign-ins a
  second. The whole sign-in makes 8 round trips to the database, one after
  another, and the last step makes 6 of them. Agrim measured three fixes for
  that wait and picked moving the database. Going from 0.65 to 0.017 is a lab
  test of that planned move, not the live app.
- 10 seconds and 0.6 seconds: a crowd, at 16 sign-ins a second.
- 5 seconds and 0.015 seconds: the shared store going down.
- 20 of 20 and 0 of 20: one sign-in sent twice at the same moment.
- 80 tries and 20 tries: guessing against four copies of the app.
- 1,200 simulated passkey attacks, none of which got in: the passkey attack test, a
  local benchmark. It does not measure speed.

---

## Certifications

Four, the same four the page shows:

- Microsoft Certified: Azure Fundamentals (AZ-900), Microsoft, August 2026
  (Cloud Concepts, Azure Services, Governance)
- Technology Job Simulation, Deloitte Australia, 2026 (Coding,
  Development, Dev Tools)
- Data Analytics Job Simulation, Deloitte Australia, 2026 (Data
  Analysis, Tableau, Forensic Tech)
- Partnering with AI in the Workplace, Datacom, 2026 (Applied AI,
  Workflow Design)

---

## Mentorship

This is a mentoring program, not a certification, and it has its own section
on the page: the Career Access Mentoring Program, Adelaide University, 2025
(Industry Mentoring, Professional Skills).

His mentor, Bart, is an APT Analyst at Google Threat Intelligence; they met
in person at Google Sydney. It was a structured 14-hour mentorship,
one-on-one, over four to six months. More than a year later they are still in
touch, and Bart still guides him in his career. Bart ran him through a full mock Google interview loop (the
online assessment, then technical, behavioural and HR rounds), his first,
which taught him to think out loud, show each step of his reasoning, and
treat a follow-up question as part of the answer. The feedback changed how
he applies: every resume is written for the specific role, in the format its
reader expects, and he chooses what to build by where he wants to be in a
few years. Bart also introduced him to software engineers at Google, put him
in touch with a recruiter for advice, and showed him around Google's Sydney
office.

---

## Awards

- Club of the Year 2025, Adelaide University Sport. Awarded for
  rebuilding Adelaide University Tennis Club from dormant status to 100+
  active members, securing $7,000+ in facility upgrades, and leading the
  merger with UniSA's tennis club.
- Intervarsity Certificate of Merit for tennis, Adelaide University Sports
  Association, 2024.
  Recognition for representing Adelaide University at UniSport Nationals.
- State team, Punjab: 3rd at the nationals.
- SA Challenge Intervarsity 2024, 1st place, men's tennis.
- Top 90, AITA U18 National Ranking, All India Tennis Association, 2022.
  Trained at the Rafa Nadal Academy in Spain, competed in junior ITF
  tournaments across India and Nepal.
- Fifteen years on court, tennis, India and Australia. Shaped how Agrim
  approaches everything else: staying patient, adjusting quickly, and
  continuing when things aren't working.

---

## How Agrim Works (engineering principles)

1. Understands the code he writes. Verifies any library before it goes in,
   and reviews and tests every change, so he can fix it when it breaks and
   answer for it in review.
2. Ships, then improves. Gets a working version live early and refines
   from real feedback rather than guessing on a whiteboard.
3. Writes code other people can read. Clear and predictable, so the
   next person, including future him, can pick it up without a guide.
4. Communicates before being asked. Flags blockers early, asks questions
   when something's unclear. Learned from leading a club and coaching
   that problems are easier to solve when raised early.
5. Focuses on the problem, not the tech. Picks tools that fit the job
   and team rather than chasing the newest framework.
6. Takes ownership. Tests thoroughly, works through edge cases, stays
   involved after shipping instead of moving on once it works locally.

---

## Frequently Asked Questions

**What's your work authorization / visa status in Australia?**
Agrim is based in Australia with full working rights, and is eligible for
the subclass 485 Temporary Graduate visa. No sponsorship is required to hire
him into a graduate role. Available now.

**What kinds of problems interest you most?**
Two threads run through Agrim's work. The first is applied AI inside real
products: the Claude-powered recommendation engine he built for Pacific
Village Explorer's village view (cut from the hackathon demo), and the
Viemo Capital voice AI internship he completed in November 2026. The second is turning messy data into something you can act
on. He has run his own monthly budget tool in VBA since September 2025,
tracking expenses, planning travel and thinking about investment, and uses
it as a real tool rather than a one-off assignment. He's most interested in
roles where both come together: software that real people use, with AI or
data doing meaningful work inside it.

**What's your strongest project and why?**
Decision Guard. It is where his judgement shows best. It checks Jira tickets,
and the plans of AI coding agents, against decisions a team has already made.
He chose plain rules over a language model, so every warning can show the line
it came from, and he chose to stay quiet when unsure. Then he tested it on 30
tickets he had not written: 8 of its 10 alerts were right, it caught 8 of the
15 real conflicts, and he published every miss. He built it alone for
Atlassian's Codegeist 2026 hackathon.

**What makes MetaPlay worth looking at?**
It was a five-person team project that ended when the course did. Agrim came
back to it alone, fixed it end to end, connected it to live external data (the
RAWG API), and deployed it to production in June 2026. It has full auth with
Google sign-in, a PostgreSQL schema that has grown from the 9 tables he
designed to 12, 53 API routes, and an admin panel. He has since added passkey
sign-in and attack-tested it: in local benchmarks, none of 1,200 simulated
passkey attacks got in. In a separate test he measured three fixes for a slow sign-in.
The one he picked, moving the database next to the app, cuts the slowest step
from 0.65 seconds to 0.017. That is a lab test of a planned move: the database
has not moved yet.
It was originally deployed on Railway, moved to Render with Aiven MySQL
when the Railway trial ended, then to Neon PostgreSQL when Aiven's free
tier started powering the database off, which gave him real experience
across three hosting setups. He has since redesigned it and hardened its
security, including a fix that normalises every URL before the static file
server sees it, so encoded or re-cased paths can't reach protected pages.

**How accurate is Decision Guard?**
On a blind test of 30 tickets written by a separate AI, 8 of its 10 alerts
were right, and it caught 8 of the 15 real conflicts. It is built to stay
quiet when unsure, so it misses some, and its alerts are advisory: a person
still decides. The results and every miss are published in the repo.

**What makes Agrim different? What stands out? Why should we hire him?**
He does not have years of industry experience yet. This is what he has done,
in the order to tell it:

1. Decision Guard, his strongest project. He built it alone for Atlassian's
   Codegeist 2026 hackathon, then tested it blind on 30 tickets he had not
   written: 8 of its 10 alerts were right, and it caught 8 of the 15 real
   conflicts. He published every miss.
2. The Viemo Capital assistant, which he built with three other interns, and
   which is in internal use. His part was most of the speech-to-text, the AI
   summaries, the name hiding and the test tool. His fix took the summaries
   from 2 of 5 to 5 of 5 action items, in a scripted 6-minute test meeting.
3. The Adelaide Rising Stars website, for a paying client. He was the sole
   developer, on a fixed quote. He built it in about three weeks, and it was live in
   September 2026. It brings in
   80+ Google Search clicks a month and has helped win 10+ new clients.
4. MetaPlay, a team project he came back to alone after the course ended. It
   first went live in June 2026, and has come through two forced hosting moves.
5. Last, as leadership: as president of Adelaide University Tennis Club he
   grew it from about 10 to 100+ active members, and it won Club of the Year
   2025.

**What are you looking for in a graduate role?**
Graduate roles in backend, distributed systems and AI engineering, and he is
open to wider software roles, data and analytics among them. Ideally somewhere the work has real users and real stakes
quickly, not a long ramp-up before touching anything that matters. In
his own words, what is next: a graduate software engineering role where AI
does real work inside a product people use, on a team with more scale than
he has had so far.

**What's the hardest bug you fixed?**
Tell this one story, and nothing that is not here. It is from his internship at
Viemo Capital, where he was one of four interns who built an assistant for live
meetings, and he built its AI summaries. The summary of a
meeting stopped updating after about four minutes. Nothing crashed. It simply
stopped changing, so in a short test everything looked fine. The cause was
that the model's replies were being cut off at the 1,500-token output cap. The
fix was size budgets and a check on the stop reason of every reply, so a cut-off
is caught instead of ignored. He then used the Python test tool he had built,
which replays scripted meetings and counts what the summary caught, to prove the
fix: from 2 of 5 to 5 of 5 action items, in a scripted 6-minute test meeting.
What he learned: a silent failure is worse than a loud one.

**What is the bug story in "How I work"?**
It is a different bug, from MetaPlay, his own app, told in five steps.
Guess: could one sign-in code be used twice, if two requests arrive at the same
moment? He wrote his guess down first: yes, at least 15 times in 20. Break: he
fired two sign-ins together, twenty times, and it failed all 20 times. Explain:
reading the code and crossing it off were two separate moves, so there was room
in between for someone else. Fix: now the database reads the code and removes
it in one move, so only one request can win. Keep: the same test, run three
times, found none, and a machine now runs it on every change he makes. The
section links to his notes, the test, the change and the runs.

**What's a time you failed and what did you learn?**
During his internship Agrim pushed straight to the main branch of the
team's shared repository without pulling first. A teammate had restructured
the project at the same time, so the two histories diverged and the merge
had to be resolved by hand, file by file. Nothing was lost, but it cost the
team time that a thirty-second pull would have saved. What he does
differently now: he confirms with everyone affected before he changes
shared code, and he does not move forward until he has that confirmation.
In practice that means pulling first, working on a branch, opening a pull
request, and waiting for a review before anything merges.

**How do you use AI tools in your work, and where do you draw the line on
relying on them?**
In his own words: "I work with AI-assisted tools, and I review and test every
change myself." He treats AI tools as something to verify, not trust blindly,
because he is the one who has to answer for the code in review and fix it when
it breaks.

**Could Aris, this assistant, be wrong?**
Yes. Aris is told to use only these notes, but can still mix things up.
Anything important is worth checking with Agrim.

**Are you open to relocation?**
Yes, based in Adelaide, happy to relocate within Australia.

**What's your availability / notice period / start date?**
Agrim has finished his degree (December 2026) and his internship at Viemo
Capital (November 2026). He contributes to Viemo Capital on flexible hours,
which does not limit his availability. He is available now for graduate
roles, including full-time ones.

**Does Agrim still work with Viemo Capital?**
Yes, as a software engineering contributor since December 2026, after his
internship there. It is on flexible hours alongside other work. It is not a
full-time job. The details of that work are private.

**How many tests does this site have?**
The site has {{E2E_TESTS}} end-to-end tests. They run against the production
build at computer and phone sizes, and include automated WCAG 2.1 AA accessibility checks.

---

## Contact

Email: agrimsh22@gmail.com (best way to reach Agrim)
LinkedIn: https://www.linkedin.com/in/agrim-sharma-821788302/
GitHub: https://github.com/Agrim1305

Agrim is based in Adelaide and happy to relocate within Australia.

Work rights: Agrim is based in Australia with full working rights, and is
eligible for the subclass 485 Temporary Graduate visa. No sponsorship is
required to hire him into a graduate role. Available now.
