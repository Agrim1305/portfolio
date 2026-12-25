"use client";

import { useRouter } from "next/navigation";
import { navLinks, sectionFor, type Section } from "@/lib/sections";
import { jumpTo } from "@/lib/step-scroll";

/* The page change: a plain sheet in the colour of the section it leads to,
   with its name, comes up; the page jumps underneath; the sheet fades into
   the section. About 1.3 seconds. */
const EASE = "cubic-bezier(0.65, 0, 0.35, 1)";
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function cover(section: Section, jump: () => void | Promise<void>) {
  const root = document.documentElement;
  if ("cover" in root.dataset) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return jump();
  root.dataset.cover = "";

  const sheet = document.createElement("div");
  sheet.className = "page-cover";
  sheet.ariaHidden = "true";
  sheet.style.background = section.background;
  sheet.style.color = section.ink;
  const line = document.createElement("p");
  const name = document.createElement("span");
  name.textContent = navLinks.find((l) => l.id === section.nav)?.label ?? "Agrim Sharma";
  line.append(name);
  sheet.append(line);
  document.body.append(sheet);
  // Above an open <dialog>, which no z-index reaches.
  sheet.popover = "manual";
  sheet.showPopover?.();

  try {
    sheet.animate({ transform: ["translateY(100%)", "none"] }, { duration: 460, easing: EASE });
    name.animate(
      { transform: ["translateY(110%)", "none"] },
      { duration: 420, delay: 240, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" },
    );
    await wait(500);
    await jump();
    await wait(300);
    name.animate({ transform: ["none", "translateY(-110%)"] }, { duration: 260, easing: "ease-in", fill: "forwards" });
    await wait(220);
    sheet.animate({ opacity: [1, 0] }, { duration: 280, easing: "ease-out", fill: "forwards" });
    await wait(280);
  } finally {
    sheet.remove();
    delete root.dataset.cover;
  }
}

/* Resolves once the home page has the section, after a move from another
   page. A page that never arrives must not keep the sheet up. */
async function arrived(id: string) {
  const until = performance.now() + 4000;
  while (!document.getElementById(id) && performance.now() < until) await wait(30);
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
      await arrived(section.id);
      jumpTo(section.id);
    });
  };
}

/* A click the browser should handle itself: a new tab, a download. */
export const isPlainClick = (e: MouseEvent | React.MouseEvent) =>
  e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
