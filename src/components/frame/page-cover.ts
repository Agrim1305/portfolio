"use client";

import { useRouter } from "next/navigation";
import { flushSync } from "react-dom";
import { squares } from "@/lib/cells";
import { rooms, sectionFor, type Section } from "@/lib/sections";
import { play as sound } from "@/lib/sound";
import { jumpTo } from "@/lib/step-scroll";

/* The page change: the first screen's squares spread from what was pressed
   until they fill the screen in the next section's colour; the page jumps
   underneath; they leave in the same order. About 1.6 seconds. */
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let pressed = { x: 0, y: 0 };
if (typeof window !== "undefined") {
  window.addEventListener("click", (e) => {
    // A key press has no place of its own: the middle of what it pressed.
    const box = e.target instanceof Element ? e.target.getBoundingClientRect() : null;
    pressed = e.detail || !box ? { x: e.clientX, y: e.clientY } : { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  }, { capture: true });
}

const play = (ms: number, draw: (t: number) => void) =>
  new Promise<void>((done) => {
    let start = 0;
    const tick = (now: number) => {
      start ||= now;
      const t = Math.min(1, (now - start) / ms);
      draw(t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
      if (t < 1) requestAnimationFrame(tick);
      else done();
    };
    requestAnimationFrame(tick);
  });

async function cover(section: Section, jump: () => void | Promise<void>) {
  const root = document.documentElement;
  if ("cover" in root.dataset) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return jump();
  root.dataset.cover = "";
  const sheet = document.createElement("canvas");
  sheet.className = "page-cover";
  sheet.ariaHidden = "true";
  document.body.append(sheet);
  // Above an open <dialog>, which no z-index reaches.
  sheet.popover = "manual";
  sheet.showPopover?.();
  const cells = squares(sheet, pressed, section.background);
  try {
    sound("squares");
    await play(760, (t) => cells.draw(t));
    await jump();
    await wait(60);
    sound("squares", -1);
    await play(780, (t) => cells.draw(t, true));
  } finally {
    sheet.remove();
    delete root.dataset.cover;
  }
}

/* A room is not in the page until it is opened; the wall it opens from is. */
const onPage = (id: string) => document.getElementById(rooms.some((r) => r.id === id) ? "work" : id);

/* Resolves once the home page has the section, after a move from another
   page. A page that never arrives must not keep the sheet up. */
async function arrived(id: string) {
  const until = performance.now() + 4000;
  while (!onPage(id) && performance.now() < until) await wait(30);
}

/* Goes to a section of the home page through the page change, from anywhere
   on the site. The address changes like any link's, so Back works. `before`
   runs under the sheet, to close whatever the link was in; with `replace`
   the address takes the current entry's place instead of adding one. */
export function useGoTo() {
  const router = useRouter();
  return (id: string, { before, replace = false }: { before?: () => void; replace?: boolean } = {}) => {
    const section = sectionFor(id);
    if (!section) return;
    const hash = `#${id}`;
    return cover(section, async () => {
      // Closed before the page jumps: closing hands focus back, and Safari
      // scrolls to whatever gets it.
      if (before) flushSync(before);
      if (onPage(section.id)) {
        const same = window.location.hash === hash || (id === "top" && !window.location.hash);
        const url = id === "top" ? window.location.pathname : hash;
        if (replace || same) window.history.replaceState(null, "", url);
        else window.history.pushState(null, "", url);
        jumpTo(section.id);
        return;
      }
      const url = id === "top" ? "/" : `/${hash}`;
      if (replace) router.replace(url);
      else router.push(url);
      await arrived(section.id);
      jumpTo(section.id);
    });
  };
}

/* A click the browser should handle itself: a new tab, a download. */
export const isPlainClick = (e: MouseEvent | React.MouseEvent) =>
  e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
