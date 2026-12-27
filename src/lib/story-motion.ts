import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/* What a story does as it is read, in its window. Everything is tied to the
   reading, so it goes back as it came, and nothing waits on a clock. Returns
   the undo. */
export function storyMotion(pane: HTMLElement) {
  const media = gsap.matchMedia(pane);
  media.add("(prefers-reduced-motion: no-preference)", () => {
    const q = gsap.utils.selector(pane);
    const on = (trigger: Element, start: string, end: string) => ({ trigger, scroller: pane, start, end, scrub: 0.5 });

    // The cover: its words arrive as the window opens, and drift as it goes.
    gsap.from(q(".story-intro > *, .story-cover figure, .story-cover dl"), {
      opacity: 0,
      y: 60,
      filter: "blur(12px)",
      duration: 0.9,
      delay: 0.28,
      stagger: 0.09,
      ease: "expo.out",
      clearProps: "filter,transform,opacity",
    });
    const cover = q(".story-cover")[0];
    gsap.fromTo(cover, { "--drift": "0px", "--dim": 1 }, { "--drift": "140px", "--dim": 0.15, ease: "none", scrollTrigger: on(cover, "top top", "bottom top") });

    // The big lines fill in, word by word.
    for (const line of q("[data-fill]")) {
      gsap.fromTo(line.children, { opacity: 0.16 }, { opacity: 1, stagger: 0.12, ease: "none", scrollTrigger: on(line, "top 82%", "bottom 48%") });
    }

    // The rest comes up a little as it is reached, and settles.
    const rise = (el: Element, from: gsap.TweenVars = {}) =>
      gsap.from(el, { opacity: 0, y: 56, ease: "power2.out", ...from, scrollTrigger: on(el, "top 98%", "top 74%") });
    for (const el of q(".story-row > :is(h2, h3), .story-detail, .story-notes > li, .story-dive > *, .story-stack, .story-foot, .story-facts > div")) rise(el);
    for (const el of q(".lab")) rise(el, { y: 120, scale: 0.92 });
    for (const el of q(".story-pictures figure")) rise(el, { scale: 0.9 });

    // Each step draws its line, then says its piece.
    for (const step of q(".story-steps > li")) {
      gsap
        .timeline({ scrollTrigger: on(step, "top 94%", "top 60%") })
        .fromTo(step, { "--line": 0 }, { "--line": 1, ease: "none" }, 0)
        .from(step.querySelectorAll(":scope > :not(.story-detail)"), { opacity: 0, y: 40, stagger: 0.12, ease: "power2.out" }, 0.05);
    }
    const flow = q(".story-flow")[0];
    if (flow) {
      gsap.from(flow.children, {
        opacity: 0,
        scale: 0.7,
        y: 60,
        stagger: 0.35,
        ease: "power2.out",
        scrollTrigger: on(flow, "top 92%", "top 44%"),
      });
    }

    // The chart's line is drawn by the reader.
    const chart = q(".story-chart")[0];
    const drawn = chart?.querySelector("path[pathLength]");
    if (chart && drawn) {
      gsap
        .timeline({ scrollTrigger: on(chart, "top 78%", "top 22%") })
        .fromTo(drawn, { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, ease: "none" })
        .from(chart.querySelector("[data-area]"), { opacity: 0, ease: "none" }, 0.35);
    }

    // The result opens from a card to the whole width, and its numbers grow.
    const result = q(".story-result")[0];
    if (result) {
      gsap.fromTo(result, { "--in": 1 }, { "--in": 0, ease: "none", scrollTrigger: on(result, "top 100%", "top 40%") });
      const numbers = result.querySelectorAll(".story-numbers > div, .story-label, .story-lesson");
      for (const number of numbers) {
        gsap.from(number, { opacity: 0, y: 50, scale: 0.86, transformOrigin: "0% 100%", scrollTrigger: on(number, "top 100%", "top 72%") });
      }
    }
  });
  // It starts before its window is on screen, when nothing has a size yet, and
  // pictures arrive late and move what is under them. Measured again each time.
  const settle = () => ScrollTrigger.refresh();
  const sizes = new ResizeObserver(settle);
  sizes.observe(pane);
  if (pane.firstElementChild) sizes.observe(pane.firstElementChild);
  pane.addEventListener("load", settle, true);
  return () => {
    sizes.disconnect();
    pane.removeEventListener("load", settle, true);
    media.revert();
  };
}
