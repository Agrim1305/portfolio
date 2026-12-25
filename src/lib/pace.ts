/* How fast the demos show their steps, in milliseconds. Slow enough for a
   first-time visitor to see each step and know what it means. Buttons, menus,
   the page change and scrolling are not here: they stay quick. */
export const PACE = {
  /** MetaPlay, "Attack it". */
  attack: {
    /** Each of the five checks. */
    check: 700,
    /** A failed check, before the result shows. */
    failed: 500,
  },
  /** Decision Guard's sample tasks. A visitor's own task is instant. */
  guard: {
    /** Arriving, before the first sample types itself. */
    arrive: 900,
    /** Each letter. */
    letter: 45,
    /** "Checking your team's decisions". */
    checking: 800,
    /** Between the verdict, the decision and the reason. */
    reveal: 500,
  },
  /** "What I can do": each blind ticket, and the server asking for its database. */
  blind: 110,
  database: 900,
  /** One sign-in sent twice, twenty times: each try, in "Security, AI and data". */
  race: 150,
  /** Built on court: the title, before the first chapter. */
  court: { title: 1100 },
  /** Pathfinder, "Try the search". */
  search: {
    /** The start and finish, before the search. */
    look: 800,
    /** Both searches. */
    search: 6000,
    /** Drawing the route. */
    route: 1500,
  },
  /** How I engineer: one person, or one try, crossing the drawing takes `cross`. */
  engineer: {
    cross: 2500,
    /** The next person steps up to the app. */
    step: 500,
    /** One trip to the database and back: far away, then side by side. */
    trip: 900,
    nearTrip: 220,
    /** The answer, before the next person. */
    answer: 900,
    /** Waiting on a store that is down: the real five seconds. */
    wait: 5000,
    /** How often the crowded app lets somebody in. */
    admit: 840,
    /** Between an attacker's tries, and the stop at the end. */
    tries: 125,
    stopped: 2500,
  },
};
