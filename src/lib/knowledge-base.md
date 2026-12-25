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

Agrim focuses on full-stack web development and applied AI, and likes
building things real people end up using. His strongest project is Decision
Guard, which checks new work in Jira against the decisions a team has already
made. The project he has kept going longest is MetaPlay, a full-stack web app
where people can search, track, and review games. It has a database, sign-in
with a password, Google or a passkey, and an admin area, and it is deployed so
anyone can use it.

In his final semester he interned on a voice AI prototype at Viemo Capital,
and he recently delivered his first paid freelance project, a website and
enquiry system for Adelaide Rising Stars Tennis Academy, delivered in three
weeks. As of December 2026 it brings in 80+ Google Search clicks a month,
its Google Business Profile has 10+ reviews, and it has helped win 10+ new
clients. Clicks from Google Search went from 20 in the 28 days to 10 October
to 83 in the 28 days to 22 December. The site has appeared in Google results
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

In his own words, opening the tennis section of the site: "I've competed
since I was a kid in India, from a top-90 national junior ranking to the
Rafa Nadal Academy and university tennis in Australia. It taught me the
habits I bring to work: training when no one's watching, competing under
pressure, and coaching others to get better."

At the Rafa Nadal Academy he met Toni Nadal, played a night tournament
match, and was on stage with Team India at the academy's inauguration
ceremony. As a junior he won an AITA tournament. His first season in
Australia brought his first title, at Tea Tree Gully Tennis Club. At
Adelaide University he plays in the UTL team: in his first year he played
UTL in Perth and UniSport Nationals in Canberra. He also coaches juniors at
Adelaide Rising Stars.

---

## Projects

Every project also has its own case study page on the site, linked below.
Project details are generated from the site's project data.

{{PROJECTS}}

What Pacific Village Explorer's hackathon demo shipped: the island flood
map (Christmas Island, Kiribati), with its sea-level timeline from 2026 to
2100 and planning layers for future development, housing, farmland and
adaptation. The village view that tracks houses, wells, farms and sacred
sites one by one was designed but cut from the demo, and the AI
recommendation engine Agrim built for it was cut with it, along with the
engine's fallback (a fixed set of adaptation options for each type of
asset, for when there is no API access). Richer prompt
context (budget, available labour, IPCC AR6 and SPREP climate data) was
researched and scoped as the next step, not shipped. Cutting the village
view was a deliberate scope decision: it is what let the team ship a demo
that worked inside the 44 hours.

### What a visitor can try on this site

- Viemo Capital: an example of one question and one answer, played with the
  real 1.9 second wait between them. It is an example, not a recording of the
  product.
- Decision Guard: type a task, or pick a sample. The app's real matching code
  checks it against its own sample decisions, in the visitor's browser, and
  shows the decision it goes against, who to ask, and the rule that fired.
- MetaPlay: "The app" shows screens of the real app with a sample account.
  "Attack it" makes a real signed sign-in message in the visitor's browser and
  runs five checks on it. The visitor can replay it, change it, or sign it on a
  fake website, and see which check stops it. "See the proof" shows the results
  of Agrim's 1,200 simulated attacks, and links to the code.
- Pathfinder: "The app" plays a recording of the real app. "Try the search"
  runs A* and Dijkstra side by side on the real streets of central Adelaide.
  The visitor can move the finish. It is slowed down on purpose, so each step
  can be seen.
- Adelaide Rising Stars: nothing to try, because it is a client's site. It
  shows the site and a chart of its clicks from Google.
- What I can do: five things to try, one for each skill, each with the real
  code behind it: a row of cards that snaps into place, the check that decides
  what Aris may open, a route finder on a grid, a server that refuses to start
  without its database, and Decision Guard's blind test.
- How I engineer: pick one of five problems from MetaPlay, watch it happen,
  then press "Fix it". It also opens "Security, AI and data", which lists the
  risks Agrim has handled and marks the ones he has only partly covered.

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

The whole sign-in makes 8 round trips to the database, one after another. The
last step makes 6 of them. Agrim measured three fixes for that wait, and
picked moving the database next to the app. He has not moved it yet, so the
live app does not have that speed today. The limit on how many people sign in
at once, the shared store and the shared count of wrong tries are built and
tested, and switched off until the app needs them. The fix for one sign-in
being used twice is part of the app, with nothing to switch on.

---

## Certifications

- Technology Job Simulation, Deloitte Australia, 2026 (Coding,
  Development, Dev Tools)
- Data Analytics Job Simulation, Deloitte Australia, 2026 (Data
  Analysis, Tableau, Forensic Tech)
- Partnering with AI in the Workplace, Datacom, 2026 (Applied AI,
  Workflow Design)
- Career Access Mentoring Program, Adelaide University, 2025 (Industry
  Mentoring, Professional Skills). His mentor, Bart, is an APT Analyst at
  Google Threat Intelligence; they met in person at Google Sydney. It was a
  structured 14-hour mentorship, one-on-one, over four to six months, and
  they have stayed in touch for more than a year since. Bart ran him through
  a full mock Google interview loop (the online assessment, then technical,
  behavioural and HR rounds), his first, which taught him to think out
  loud, show each step of his reasoning, and treat a follow-up question as
  part of the answer. The feedback changed how he applies: every resume is
  written for the specific role, in the format its reader expects, and he
  chooses what to build by where he wants to be in a few years. Bart also
  introduced him to software engineers at Google, put him in touch with a
  recruiter for advice, and showed him around Google's Sydney office.
- Microsoft Certified: Azure Fundamentals (AZ-900), Microsoft, August 2026
  (Cloud Concepts, Azure Services, Governance)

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

1. Understands the code he writes. Can walk through any line and explain
   why it's there. Verifies any library before it goes in, and reviews and
   tests every change, so he can fix it when it breaks and answer for it in
   review.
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
It's the project Agrim took furthest past the point most
students stop: a five-person team project that ended when the course
did, which he then came back to alone, fixed end-to-end, connected to
live external data (the RAWG API), and deployed to production. It's the
clearest evidence of the difference between building for a grade and
shipping because he wanted it to exist. Full auth with Google sign-in, a
PostgreSQL schema that has grown from the 9 tables he designed to 12, 47 API
routes, and an admin panel. It first went live in June 2026, and he has
since added passkey sign-in and attack-tested it: in local benchmarks, none
of 1,200 simulated attacks got in. He also load-tested that sign-in and
measured three fixes. The one he picked, moving the database next to the app,
cuts the slowest step from 0.65 seconds to 0.017 in tests. The database has
not moved yet.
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

**Why should we hire you over someone with more experience?**
Agrim doesn't have years of industry experience yet, but he has a track
record of taking ownership past the point where most people stop:
turning a dormant university club into 100+ members and Club of the
Year, finishing a team project alone after the course ended, and holding
himself to engineering discipline most graduates haven't developed yet
(never committing code he can't personally explain, deploying from day
one rather than at the end). What he's looking for is the chance to
apply that same follow-through inside a team with more scale than he's
had access to so far.

**What are you looking for in a graduate role?**
Graduate roles in software engineering, AI, data, and analytics. Ideally somewhere the work has real users and real stakes
quickly, not a long ramp-up before touching anything that matters. In
his own words, what is next: a graduate software engineering role where AI
does real work inside a product people use, on a team with more scale than
he has had so far.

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
Agrim works with AI-assisted tools, and he reviews and tests every change
himself. He treats AI tools as something to verify, not trust blindly. He
follows a personal rule of never committing code he can't explain line by
line, and adds his own comment to any AI-generated code chunk before
accepting it. He'll use AI to move faster on boilerplate or to unblock
himself after a genuine debugging attempt, but the understanding has to
be his, because he's the one who has to answer for it in review and fix
it when it breaks. This portfolio's own AI assistant is a working example
of that approach, grounded in a real knowledge base he wrote, not
free-floating generation.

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
The site has 280 end-to-end tests. They run against the production build on
desktop and mobile, and include automated WCAG 2.1 AA accessibility checks.

---

## Contact

Email: agrimsh22@gmail.com (best way to reach Agrim)
LinkedIn: https://www.linkedin.com/in/agrim-sharma-821788302/
GitHub: https://github.com/Agrim1305

Agrim is based in Adelaide and happy to relocate within Australia.

Work rights: Agrim is based in Australia with full working rights, and is
eligible for the subclass 485 Temporary Graduate visa. No sponsorship is
required to hire him into a graduate role. Available now.
