"use client";

import { SoundSwitch } from "@/components/frame/sound-switch";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import Link from "next/link";
import { isPlainClick, useGoTo } from "@/components/frame/page-cover";
import { Sheet } from "@/components/sheet";
import { navLinks, sectionFor } from "@/lib/sections";
import { play } from "@/lib/sound";
import { OPENING_EVENT } from "@/lib/step-mode";
import { useView } from "@/lib/step-scroll";

function Resume() {
  return (
    <a href="/resume.pdf" target="_blank" rel="noopener noreferrer" className="nav-resume">
      Resume
    </a>
  );
}

/* The top bar and, on phones, its menu. The links are real addresses, so
   they work with JavaScript off and Back returns through them; a click goes
   through the page change. */
export function Nav() {
  const { id } = useView();
  const active = id ? sectionFor(id)?.nav : undefined;
  const [open, setOpen] = useState(false);
  const goTo = useGoTo();

  // The open menu has a history entry of its own, so Back closes it.
  function openMenu() {
    ringed.current = menuButton.current?.matches(":focus-visible") ?? false;
    window.history.pushState(null, "");
    setOpen(true);
    play("menu");
  }
  const closeMenu = () => window.history.back();
  const menuButton = useRef<HTMLButtonElement>(null);
  // Opened from the keyboard. Safari rings any focus a script moves, taps
  // included, so closing has to say which it was.
  const ringed = useRef(false);
  const onPopState = useEffectEvent(() => {
    if (!open) return;
    setOpen(false);
    play("menu", -1);
    // Closing hands focus back to the button, but going back to an address
    // with a section in it can make the browser drop it a moment later.
    setTimeout(() => {
      if (document.activeElement === document.body) {
        const how: FocusOptions & { focusVisible: boolean } = { preventScroll: true, focusVisible: ringed.current };
        menuButton.current?.focus(how);
      }
    }, 60);
  });
  useEffect(() => {
    const pop = () => onPopState();
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);

  function links(inMenu: boolean) {
    return navLinks.map(({ id, label }, i) => (
      <Link
        key={id}
        href={`/#${id}`}
        prefetch={false}
        style={{ "--i": i } as React.CSSProperties}
        aria-current={active === id ? "true" : undefined}
        onClick={(e) => {
          if (!isPlainClick(e)) return;
          e.preventDefault();
          goTo(id, inMenu ? { before: () => setOpen(false), replace: true } : {});
        }}
      >
        <span>{label}</span>
      </Link>
    ));
  }

  return (
    <header className="nav">
      <Link
        href="/"
        prefetch={false}
        aria-label="agrim, back to the first screen"
        className="nav-mark"
        onClick={(e) => {
          if (!isPlainClick(e)) return;
          e.preventDefault();
          if (id === "top" && window.scrollY < 4) window.dispatchEvent(new Event(OPENING_EVENT));
          else goTo("top");
        }}
      >
        agrim
      </Link>
      <nav aria-label="Sections" className="nav-links">
        {links(false)}
      </nav>
      <SoundSwitch />
      <Resume />
      <button
        ref={menuButton}
        type="button"
        className="nav-menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={openMenu}
      >
        Menu
      </button>

      <Sheet open={open} onClose={closeMenu} label="Menu" className="menu">
        <div className="menu-body">
          <div className="menu-head">
            <Link
              href="/"
              prefetch={false}
              aria-label="agrim, back to the first screen"
              onClick={(e) => {
                if (!isPlainClick(e)) return;
                e.preventDefault();
                goTo("top", { before: () => setOpen(false), replace: true });
              }}
            >
              agrim
            </Link>
            <button type="button" onClick={closeMenu}>
              Close
            </button>
          </div>
          <nav aria-label="Sections">{links(true)}</nav>
          <div className="menu-foot">
            <Resume />
            <a href="mailto:agrimsh22@gmail.com">Email me</a>
          </div>
        </div>
      </Sheet>
    </header>
  );
}
