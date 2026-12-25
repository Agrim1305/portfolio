/* One gesture, one section. This is the only switch: set it to false and the
   home page is an ordinary scrolling page, with nothing else to change. */
export const STEP_SCROLL = true;

/* Where the page steps: a screen tall enough to hold a section. Everywhere
   else, and with JavaScript off, it scrolls normally. Under reduced motion it
   still steps, and each section is simply there. */
export const STEP_QUERY = [
  "(min-width: 921px) and (min-height: 620px)",
  "(max-width: 920px) and (min-height: 540px)",
].join(", ");

// On window: play the opening again (see boot-script.ts).
export const OPENING_EVENT = "opening:play";
