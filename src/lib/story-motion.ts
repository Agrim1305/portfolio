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
    const wide = window.innerWidth > 920;

    // The cover: its words arrive as the window opens, and drift as it goes.
    gsap.from(q(".story-cover .story-wrap > *"), {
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

    // Pictures open out from their middle until they fill their place, and
    // the picture itself settles inside.
    for (const figure of q("figure:not(.story-chart)")) {
      const picture = figure.querySelector("img");
      if (!picture) continue;
      const big = !figure.closest(".story-pictures");
      gsap.fromTo(
        picture,
        { clipPath: `inset(${big ? "16% 24%" : "10% 14%"} round 60px)`, scale: big ? 1.16 : 1.1 },
        { clipPath: "inset(0% 0% round 28px)", scale: 1, ease: "none", scrollTrigger: on(figure, "top 96%", big ? "top 24%" : "top 45%") },
      );
      const caption = figure.querySelector("figcaption");
      if (caption) gsap.from(caption, { opacity: 0, y: 16, scrollTrigger: on(figure, "bottom 100%", "bottom 86%") });
    }

    // The task grows from a card to the whole width, in the story's colour.
    const task = q('[data-part="Task"]')[0];
    if (task) {
      gsap.fromTo(
        task,
        { "--open": 0 },
        { "--open": 1, ease: "none", scrollTrigger: on(task, "top 88%", "top 22%") },
      );
    }

    // Each step comes in from its own side, over a line that draws itself.
    for (const step of q(".story-steps > li")) {
      gsap
        .timeline({ scrollTrigger: on(step, "top 94%", "top 58%") })
        .fromTo(step, { "--line": 0 }, { "--line": 1, ease: "none" }, 0)
        .from(step.children[0], { opacity: 0, x: wide ? -70 : 0, y: wide ? 0 : 34, ease: "power2.out" }, 0)
        .from([...step.children].slice(1), { opacity: 0, x: wide ? 70 : 0, y: wide ? 0 : 34, stagger: 0.12, ease: "power2.out" }, 0.1);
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

    // The result rises in its curve, and its numbers grow into place.
    const result = q(".story-result")[0];
    if (result) {
      gsap.fromTo(result, { "--curve": "180px" }, { "--curve": wide ? "60px" : "34px", ease: "none", scrollTrigger: on(result, "top 100%", "top 30%") });
      const numbers = result.querySelectorAll(".story-numbers > div, .story-label, .story-lesson, .story-lesson + p");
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
  pane.addEventListener("toggle", settle, true);
  return () => {
    sizes.disconnect();
    pane.removeEventListener("load", settle, true);
    pane.removeEventListener("toggle", settle, true);
    media.revert();
  };
}
