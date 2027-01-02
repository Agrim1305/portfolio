# Personal Portfolio, agrimsharma.com

My personal portfolio. It introduces who I am, the projects I've built, my
experience, and how to get in touch. Live at
[agrimsharma.com](https://agrimsharma.com).

Built from scratch rather than from a template, so the layout, interactions, and
content are my own.

## Built with

- **Next.js** (App Router) and **React**
- **TypeScript**
- **Tailwind CSS v4**
- **Aris**, a streaming AI assistant backed by the Anthropic API, who is told
  to answer only from my notes, and was tested on it (`src/lib/knowledge-base.md` and the project data)
- A home page of 9 sections set in Archivo, with a wall of work. Viemo Capital
  and four projects open from it over the whole screen. Where motion is allowed
  and the window is tall enough, one push opens the first screen's own squares
  onto the wall, and squares close and open between every two sections after it.
  Everywhere else it is an ordinary page, and every animation has a
  `prefers-reduced-motion` path
- Demos a visitor can try, running the real code of Decision Guard and
  Pathfinder in the browser
- Case study pages for every project (`/projects/[slug]`), generated from a
  single data file (`src/lib/projects.ts`) that also feeds the AI assistant.
  Nothing in them is folded away, and MetaPlay's has "What broke, and how I
  fixed it" to try
- Deployed on **Vercel**

## Running it locally

Requires Node.js 20.9 or newer. Set `ANTHROPIC_API_KEY` in `.env.local` for the
AI assistant.

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

To build for production:

```bash
npm run build
npm start
```

## Project structure

```
src/
  app/           App Router entry, layout, metadata, and the /api/chat route
  components/    One component per section (hero, projects, leadership, …)
  lib/           Knowledge base the AI assistant answers from
public/          Images and the resume PDF
```

## Notes

- Security headers (CSP, HSTS, X-Frame-Options, and others) are configured in
  `next.config.ts`.
- Images are optimised and served through the Next.js image pipeline.
- `/api/chat` streams responses from Claude and is told to answer only from
  my notes, and was tested on it. It has a small in-memory rate limit.
