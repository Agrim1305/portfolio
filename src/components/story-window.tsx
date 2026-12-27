"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { LEAVE_STORY_EVENT, OPEN_CASE_EVENT } from "@/components/ask-agrim";
import { isPlainClick } from "@/components/frame/page-cover";
import { StoryAris } from "@/components/story-aris";
import { Sheet } from "@/components/sheet";
import { isStory, Out, PARTS, StoryOf, storyLinks, storyTitle } from "@/components/story";
import { caseStudyPath, projects } from "@/lib/projects";
import { ROLE_STORY, sectionFor } from "@/lib/sections";
import { StoryGuide } from "@/components/story-guide";
import { smoothWheel } from "@/lib/smooth-wheel";
import { storyMotion } from "@/lib/story-motion";

const addressOf = (id: string) => (projects.some((p) => p.slug === id) ? caseStudyPath(id) : `#story-${id}`);

/* The story the address bar names, if any. */
function storyInAddress() {
  const { hash, pathname } = window.location;
  const id = hash.match(ROLE_STORY)?.[1] ?? pathname.match(/^\/projects\/([^/]+)$/)?.[1];
  return isStory(id) ? id : null;
}

// How long the window takes to fold away before the next story (story.css).
const FOLD_MS = 340;

// His own story, which he tells himself.
const ARIS = "portfolio-ai-assistant";

/* The window every "How I built it" opens. It listens for clicks on the
   page's own links (`data-expand`), which lead to the same story as a page,
   so a new tab, a shared link or a visit without JavaScript all work. The
   address bar shows the story's own address while it is open. */
export function StoryWindow() {
  const [open, setOpen] = useState<string | null>(null);
  // Stays while the window closes, so it doesn't empty on the way out.
  const [shown, setShown] = useState<string | null>(null);
  if (open && open !== shown) setShown(open);
  const [part, setPart] = useState<string | null>(null);
  const pane = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  // Slides behind the names of the parts, to the one being read.
  const pill = useRef<HTMLElement>(null);
  // What to hand focus back to, and whether it was reached by keyboard: Safari
  // rings any focus a script moves, taps included.
  const opener = useRef<{ link: Element | null; focusVisible: boolean }>({ link: null, focusVisible: false });
  // Whether opening added a history entry that closing should take back.
  const pushed = useRef(false);

  /* The window grows out of `source`, and folds back into it. */
  function growFrom(source: Element | null) {
    const r = source?.getBoundingClientRect();
    const seen = r && r.width > 0 && r.bottom > 0 && r.top < window.innerHeight;
    const dialog = pill.current?.closest("dialog") ?? document.querySelector<HTMLElement>(".story-window");
    dialog?.style.setProperty(
      "--from",
      seen ? `${r.top}px ${window.innerWidth - r.right}px ${window.innerHeight - r.bottom}px ${r.left}px` : "42% 30%",
    );
  }

  function show(id: string, source: Element | null = null) {
    if (open === id) return;
    if (open) return swap(id);
    growFrom(source);
    const link = document.activeElement;
    opener.current = { link, focusVisible: link?.matches(":focus-visible") ?? false };
    window.history.pushState(null, "", addressOf(id));
    pushed.current = true;
    setPart(null);
    setOpen(id);
  }

  function swap(id: string) {
    const dialog = pane.current!.closest("dialog")!;
    dialog.toggleAttribute("data-folded", true);
    window.history.replaceState(null, "", addressOf(id));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(
      () => {
        setPart(null);
        setOpen(id);
        dialog.removeAttribute("data-folded");
        dialog.focus();
      },
      still ? 0 : FOLD_MS,
    );
  }

  function close() {
    if (pushed.current) return window.history.back(); // popstate closes it
    window.history.replaceState(null, "", `#${sectionFor(`story-${open}`)!.id}`);
    setOpen(null);
  }

  // A new story starts at its top.
  useLayoutEffect(() => {
    if (!open || !pane.current) return;
    pane.current.scrollTo({ top: 0, behavior: "instant" });
    const unmove = storyMotion(pane.current);
    const unwheel = smoothWheel(pane.current);
    return () => {
      unmove();
      unwheel();
    };
  }, [open, shown]);

  useLayoutEffect(() => {
    const at = pill.current?.parentElement?.querySelector<HTMLElement>("[aria-current]");
    if (!pill.current) return;
    pill.current.style.opacity = at ? "1" : "0";
    if (at) Object.assign(pill.current.style, { translate: `${at.offsetLeft}px`, width: `${at.offsetWidth}px` });
  }, [part, shown]);

  const onAddress = useEffectEvent(() => {
    const id = storyInAddress();
    // Reached by Back or Forward, the entry behind it is already there.
    if (id !== open) pushed.current = id !== null;
    setOpen(id);
    if (id || !open) return;
    // Closing hands focus back by itself, but going back to an address with a
    // section in it can make the browser drop it a moment later.
    setTimeout(() => {
      const { link, focusVisible } = opener.current;
      const how: FocusOptions & { focusVisible: boolean } = { preventScroll: true, focusVisible };
      if (document.activeElement === document.body && link instanceof HTMLElement) link.focus(how);
    }, 60);
  });
  const onClick = useEffectEvent((e: MouseEvent) => {
    const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[data-expand]") : null;
    if (!link || !isPlainClick(e)) return;
    e.preventDefault();
    show(link.dataset.expand!, link.closest("[data-card]") ?? link);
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
    // The chat is taking the visitor to a section, address and all.
    const leave = () => setOpen(null);
    window.addEventListener(LEAVE_STORY_EVENT, leave);
    window.addEventListener(OPEN_CASE_EVENT, aris);
    return () => {
      window.removeEventListener("popstate", address);
      document.removeEventListener("click", click);
      window.removeEventListener(LEAVE_STORY_EVENT, leave);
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
              <i ref={pill} aria-hidden />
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
          <div ref={pane} className="story-pane" data-story={shown} tabIndex={0} role="region" aria-labelledby="story-title" onScroll={onScroll}>
            <StoryOf id={shown} level={2} />
            {shown === ARIS && <StoryGuide pane={pane} />}
          </div>
          {shown !== ARIS && <StoryAris key={shown} id={shown} />}
        </>
      )}
    </Sheet>
  );
}
