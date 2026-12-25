/* One gesture, one section. Off: the home page is an ordinary scrolling page,
   at every size. This is the only switch. */
export const STEP_SCROLL: boolean = false;

/* Where the page steps, when it does: motion allowed, and a screen tall enough to hold a
   section. Everywhere else, and with JavaScript off, it scrolls normally. */
export const STEP_QUERY = [
  "(prefers-reduced-motion: no-preference) and (min-width: 921px) and (min-height: 620px)",
  "(prefers-reduced-motion: no-preference) and (max-width: 920px) and (min-height: 540px)",
].join(", ");

// On window: play the opening again (see boot-script.ts).
export const OPENING_EVENT = "opening:play";
