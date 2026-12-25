"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { X } from "lucide-react";
import { OPEN_CASE_EVENT } from "@/components/ask-agrim";
import { cover, isPlainClick } from "@/components/frame/page-cover";
import { Sheet } from "@/components/sheet";
import { isStory, Out, PARTS, storyLook, StoryOf, storyLinks, storyTitle } from "@/components/story";
import { caseStudyPath, projects } from "@/lib/projects";
import { ROLE_STORY, sectionFor, sections } from "@/lib/sections";

const addressOf = (id: string) => (projects.some((p) => p.slug === id) ? caseStudyPath(id) : `#story-${id}`);

/* The story the address bar names, if any. */
function storyInAddress() {
  const { hash, pathname } = window.location;
  const id = hash.match(ROLE_STORY)?.[1] ?? pathname.match(/^\/projects\/([^/]+)$/)?.[1];
  return isStory(id) ? id : null;
}

/* The window every "How I built it" opens. It listens for clicks on the
   page's own links (`data-expand`), which lead to the same story as a page,
   so a new tab, a shared link or a visit without JavaScript all work. The
   address bar shows the story's own address while it is open. Opening, closing
   and the next story all go through the page change. */
export function StoryWindow() {
  const [open, setOpen] = useState<string | null>(null);
  // Stays while the window closes, so it doesn't empty on the way out.
  const [shown, setShown] = useState<string | null>(null);
  if (open && open !== shown) setShown(open);
  const [part, setPart] = useState<string | null>(null);
  const pane = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  // What to hand focus back to, and whether it was reached by keyboard: Safari
  // rings any focus a script moves, taps included.
  const opener = useRef<{ link: Element | null; focusVisible: boolean }>({ link: null, focusVisible: false });
  // Whether opening added a history entry that closing should take back.
  const pushed = useRef(false);

  /* Under the sheets, or at once where one is already up: Back pressed during
     a change must still count. */
  function change(id: string | null, address?: () => void) {
    const { background, ink, label } = sections.find((s) => s.id === document.documentElement.dataset.at) ?? sections[0];
    const apply = () => {
      address?.();
      setPart(null);
      flushSync(() => setOpen(id));
    };
    if (!cover(id ? storyLook(id) : { background, ink, name: label }, apply)) apply();
  }

  function show(id: string) {
    if (open === id || "cover" in document.documentElement.dataset) return;
    if (open) return change(id, () => window.history.replaceState(null, "", addressOf(id)));
    const link = document.activeElement;
    opener.current = { link, focusVisible: link?.matches(":focus-visible") ?? false };
    change(id, () => {
      window.history.pushState(null, "", addressOf(id));
      pushed.current = true;
    });
  }

  function close() {
    if (pushed.current) return window.history.back(); // popstate closes it
    const to = `#${sectionFor(`story-${open}`)!.id}`;
    change(null, () => window.history.replaceState(null, "", to));
  }

  // A new story starts at its top.
  useEffect(() => {
    if (pane.current) pane.current.scrollTop = 0;
  }, [open]);

  const onAddress = useEffectEvent(() => {
    const id = storyInAddress();
    // Reached by Back or Forward, the entry behind it is already there.
    if (id === open) return;
    pushed.current = id !== null;
    change(id, () => {
      if (id) return;
      // Closing hands focus back by itself, but going back to an address with a
      // section in it can make the browser drop it a moment later.
      setTimeout(() => {
        const { link, focusVisible } = opener.current;
        const how: FocusOptions & { focusVisible: boolean } = { preventScroll: true, focusVisible };
        if (document.activeElement === document.body && link instanceof HTMLElement) link.focus(how);
      }, 60);
    });
  });
  const onClick = useEffectEvent((e: MouseEvent) => {
    const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[data-expand]") : null;
    if (!link || !isPlainClick(e)) return;
    e.preventDefault();
    show(link.dataset.expand!);
  });
  const onAris = useEffectEvent((e: Event) => {
    const { detail } = e as CustomEvent<string>;
    if (!isStory(detail)) return;
    e.preventDefault();
    show(detail);
  });
  useEffect(() => {
    const address = () => onAddress();
    const click = (e: MouseEvent) => onClick(e);
    const aris = (e: Event) => onAris(e);
    // A shared link straight to a role's story.
    const linked = window.location.hash.match(ROLE_STORY)?.[1];
    if (linked) queueMicrotask(() => setOpen(linked));
    window.addEventListener("popstate", address);
    document.addEventListener("click", click);
    window.addEventListener(OPEN_CASE_EVENT, aris);
    return () => {
      window.removeEventListener("popstate", address);
      document.removeEventListener("click", click);
      window.removeEventListener(OPEN_CASE_EVENT, aris);
    };
  }, []);

  const parts = () => [...pane.current!.querySelectorAll<HTMLElement>("[data-part]")];
  function onScroll() {
    const p = pane.current!;
    const max = p.scrollHeight - p.clientHeight;
    line.current!.style.scale = `${max > 0 ? p.scrollTop / max : 1} 1`;
    setPart(parts().findLast((s) => s.offsetTop - p.scrollTop < p.clientHeight * 0.45)?.dataset.part ?? null);
  }

  return (
    <Sheet open={open !== null} onClose={close} labelledBy="story-title" className="story-window">
      {shown && (
        <>
          <div className="story-bar">
            <b aria-hidden>{storyTitle(shown)}</b>
            <nav aria-label="Parts of the story">
              {PARTS.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-current={part === name ? "true" : undefined}
                  onClick={() => parts().find((s) => s.dataset.part === name)?.scrollIntoView()}
                >
                  {name}
                </button>
              ))}
            </nav>
            <div className="story-bar-links">
              {storyLinks(shown).map((l) => (
                <Out key={l.label} href={l.url}>
                  {l.label}
                </Out>
              ))}
            </div>
            <button type="button" onClick={close} aria-label="Close the story">
              <X aria-hidden />
            </button>
            <span ref={line} className="story-progress" />
          </div>
          {/* Focusable, so the keyboard can scroll it. */}
          <div ref={pane} className="story-pane" tabIndex={0} role="region" aria-labelledby="story-title" onScroll={onScroll}>
            <StoryOf id={shown} level={2} />
          </div>
        </>
      )}
    </Sheet>
  );
}
