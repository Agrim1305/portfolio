import { STEP_QUERY, STEP_SCROLL } from "./step-mode.ts";

/* Runs in the head, before anything is painted, on the home page only.

   It marks the page as stepping, so the first paint already has the right
   layout, and starts the opening (see opening.tsx): once a visit, never on a
   link into the page or under reduced motion. If the opening's own script
   hasn't claimed it within 1.5 seconds, or the visitor touches, scrolls or
   types first, the sheet comes off and there is no opening that visit. */
export const OPENING_WAIT_MS = 1500;

export const bootScript = `(function () {
  var root = document.documentElement;
  if (location.pathname !== "/") return;
  if (${STEP_SCROLL} && matchMedia(${JSON.stringify(STEP_QUERY)}).matches) root.setAttribute("data-step", "");
  try {
    if (sessionStorage.getItem("opened")) return;
    sessionStorage.setItem("opened", "1");
  } catch (e) {
    return;
  }
  if (location.hash.length > 1 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  root.setAttribute("data-boot", "");
  var inputs = ["pointerdown", "touchstart", "wheel", "keydown"];
  function done(e) {
    inputs.forEach(function (type) { removeEventListener(type, done, true); });
    if (root.getAttribute("data-boot") !== "") return;
    if (e && e.cancelable && !e.metaKey && !e.ctrlKey && !e.altKey) e.preventDefault();
    root.removeAttribute("data-boot");
  }
  inputs.forEach(function (type) { addEventListener(type, done, { capture: true, passive: false }); });
  setTimeout(done, ${OPENING_WAIT_MS});
})();`;
