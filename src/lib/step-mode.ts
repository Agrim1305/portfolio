/* One gesture, one section. This is the only switch: set it to false and the
   home page is an ordinary scrolling page, with nothing else to change. */
export const STEP_SCROLL = true;

/* Where the page steps: motion allowed, and a screen tall enough to hold a
   section. Everywhere else, and with JavaScript off, it scrolls normally. */
export const STEP_QUERY = [
  "(prefers-reduced-motion: no-preference) and (min-width: 921px) and (min-height: 620px)",
  "(prefers-reduced-motion: no-preference) and (max-width: 920px) and (min-height: 540px)",
].join(", ");

// On window: play the opening again (see boot-script.ts).
export const OPENING_EVENT = "opening:play";
