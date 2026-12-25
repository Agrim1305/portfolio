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
  /** Pathfinder, "Try the search". */
  search: {
    /** The start and finish, before the search. */
    look: 800,
    /** Both searches. */
    search: 6000,
    /** Drawing the route. */
    route: 1500,
  },
};
