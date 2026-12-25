"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent } from "react";
import { arrived, cover, isPlainClick, useGoTo } from "@/components/frame/page-cover";
import { isStory, storyLook } from "@/components/story";

/* On a case study's own page, its links to the next story and back to the home
   page go through the page change. They stay ordinary links without it. */
export function StoryPageLinks() {
  const router = useRouter();
  const goTo = useGoTo();
  const onClick = useEffectEvent((e: MouseEvent) => {
    const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>(".story a[href^='/']") : null;
    if (!link || !isPlainClick(e)) return;
    const { pathname, hash } = link;
    const id = pathname.match(/^\/projects\/([^/]+)$/)?.[1];
    if (!isStory(id) && !hash) return;
    e.preventDefault();
    e.stopPropagation();
    if (!isStory(id)) return goTo(hash.slice(1));
    cover(storyLook(id), async () => {
      router.push(pathname);
      const { name } = storyLook(id);
      await arrived(() => document.getElementById("story-title")?.textContent === name);
      window.scrollTo({ top: 0, behavior: "instant" });
    });
  });
  useEffect(() => {
    // Before the link's own handler, which would start the move at once.
    const click = (e: MouseEvent) => onClick(e);
    document.addEventListener("click", click, { capture: true });
    return () => document.removeEventListener("click", click, { capture: true });
  }, []);
  return null;
}
