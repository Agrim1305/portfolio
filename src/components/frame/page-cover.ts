"use client";

import { useRouter } from "next/navigation";
import { navLinks, sectionFor, type Section } from "@/lib/sections";
import { jumpTo } from "@/lib/step-scroll";

/* The page change, for the menu and the stories: a sheet in the colour of where
   it leads, with its name, rises over the page, a quieter one just behind it;
   the page changes underneath; and both leave through the top. Nothing fades.
   About 1.3 seconds. */
const EASE = "cubic-bezier(0.65, 0, 0.35, 1)";
const RISE_MS = 480;
const BEHIND_MS = 90;
const HOLD_MS = 130;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type Look = { background: string; ink: string; name: string };

/* Runs `change` under the sheets, or at once under reduced motion. False if
   another change is still on its way, and then nothing is run. */
export function cover({ background, ink, name }: Look, change: () => void | Promise<void>) {
  const root = document.documentElement;
  if ("cover" in root.dataset) return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    change();
    return true;
  }
  root.dataset.cover = "";
  const layer = document.createElement("div");
  layer.className = "page-cover";
  layer.ariaHidden = "true";
  layer.style.setProperty("--sheet", background);
  layer.style.color = ink;
  const behind = document.createElement("i");
  const sheet = document.createElement("p");
  sheet.textContent = name;
  layer.append(behind, sheet);
  document.body.append(layer);
  // Above an open <dialog>, which no z-index reaches.
  layer.popover = "manual";
  layer.showPopover?.();

  const move = (from: string, to: string) =>
    [sheet, behind].forEach((el, i) =>
      el.animate({ translate: [from, to] }, { duration: RISE_MS, delay: i * BEHIND_MS, easing: EASE, fill: "both" }),
    );
  void (async () => {
    try {
      move("0 100%", "0 0");
      await wait(RISE_MS + BEHIND_MS);
      await change();
      // A dialog that opened just now is on top: back above it.
      layer.hidePopover?.();
      layer.showPopover?.();
      await wait(HOLD_MS);
      // The new page is ready to use as soon as it starts to show.
      delete root.dataset.cover;
      move("0 0", "0 -100%");
      await wait(RISE_MS + BEHIND_MS);
    } catch {
      delete root.dataset.cover;
    } finally {
      layer.remove();
    }
  })();
  return true;
}

const lookOf = (section: Section): Look => ({
  background: section.background,
  ink: section.ink,
  name: navLinks.find((l) => l.id === section.nav)?.label ?? "Agrim Sharma",
});

/* Resolves once the page asked for is there. One that never arrives must not
   keep the sheet up. */
export async function arrived(there: () => boolean) {
  const until = performance.now() + 4000;
  while (!there() && performance.now() < until) await wait(30);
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
    cover(lookOf(section), async () => {
      before?.();
      if (document.getElementById(section.id)) {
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
      await arrived(() => document.getElementById(section.id) !== null);
      jumpTo(section.id);
    });
  };
}

/* A click the browser should handle itself: a new tab, a download. */
export const isPlainClick = (e: MouseEvent | React.MouseEvent) =>
  e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
