"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal, flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { ArrowUp, Maximize2, Minimize2, Minus } from "lucide-react";
import { EmailDraft, HowIGotThis, Spotlight, WRITTEN_HOW, type How } from "@/components/aris-answer";
import { Cloud } from "@/components/cloud";
import { Dock, DOCK_PX } from "@/components/dock";
import { useGoTo } from "@/components/frame/page-cover";
import { emailTopic, listedSection } from "@/lib/aris-tools";
import { caseStudyPath, slugFromCaseStudyUrl } from "@/lib/projects";
import { targetOf } from "@/lib/section-questions";
import { jumpTo, useView } from "@/lib/step-scroll";
import { EXPLAIN, GENERAL, ON_SECTION, OPENERS, storyQuestions, type Written } from "@/lib/written-answers";

// Small models sometimes emit **bold** or __underline__ despite the prompt
// forbidding it; strip the wrappers so a slip renders as plain text.
function stripStrayMarkdown(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1");
}

function renderLineWithLinks(line: string) {
  const urlPattern = /(https?:\/\/[^\s]+)/g;
  const parts = stripStrayMarkdown(line).split(urlPattern);

  return parts.map((part, i) => {
    if (!part.match(urlPattern)) return <span key={i}>{part}</span>;

    // Trailing punctuation reads as part of the sentence, not the URL.
    const trailingPunctuation = part.match(/[).,;:!?]+$/)?.[0] ?? "";
    const cleanUrl = trailingPunctuation
      ? part.slice(0, -trailingPunctuation.length)
      : part;

    return (
      <span key={i}>
        <a
          href={cleanUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent underline decoration-1 underline-offset-2 hover:decoration-2 transition-colors break-all"
        >
          {cleanUrl}
        </a>
        {trailingPunctuation}
      </span>
    );
  });
}

// Mirrors the formatting the system prompt asks for: blank lines separate
// paragraphs, and a run of "- " lines is a bullet list.
function renderMessageContent(content: string) {
  return content
    .trim()
    .split(/\n\s*\n/)
    .map((block, blockIndex) => {
      const lines = block.split("\n").filter((l) => l.trim().length > 0);
      const isBulletBlock =
        lines.length > 0 && lines.every((l) => l.trim().startsWith("- "));

      if (isBulletBlock) {
        return (
          <ul key={blockIndex} className="list-disc pl-4 space-y-1 my-1">
            {lines.map((line, i) => (
              <li key={i}>
                {renderLineWithLinks(line.trim().replace(/^-\s+/, ""))}
              </li>
            ))}
          </ul>
        );
      }

      return (
        <p key={blockIndex} className={blockIndex > 0 ? "mt-2" : ""}>
          {renderLineWithLinks(lines.join(" "))}
        </p>
      );
    });
}

type Message = {
  role: "user" | "assistant";
  content: string;
  how?: How;
  /** An email to put under the answer, by its topic. */
  draft?: string;
  /** One of the written answers, whether what it is about is on the page (a
      phone leaves some out), and the section it was asked on. */
  written?: Written;
  canPoint?: boolean;
  section?: string | null;
};

/* What he offers in the chat on a section, or on a page without one. */
function offersFor(section: string | null, story?: string): Written[] {
  if (story) return storyQuestions(story);
  const here = section ? ON_SECTION[section] : undefined;
  return here ? [{ q: EXPLAIN, a: here.simple }, ...here.questions] : GENERAL;
}

const HOW_PARTS = ["job", "read", "used", "limit"] as const;
const isHow = (e: Partial<How>): e is How => HOW_PARTS.every((k) => typeof e[k] === "string");

// A phone's keyboard would cover the answer, so there the window takes focus
// and the visitor taps the box to type.
const isTouch = () => window.matchMedia("(pointer: coarse)").matches;
// As far as the chat goes over the page: there it closes to show a section.
const COVERS_PAGE = "(max-width: 920px)";

const INTRO_MESSAGE: Message = {
  role: "assistant",
  content:
    "Hi, I'm Aris. Ask me anything about Agrim's work.",
};

const never = () => () => {};
const OPEN_EVENT = "ask:open";
const TOGGLE_EVENT = "ask:toggle";

/* Opens the assistant from anywhere on the page, optionally with a question
   for the real chat, or with one of his written answers. */
export function openAsk(first?: string | Written) {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: first }));
}

/* Opens it, or closes it if it is open. */
export const toggleAsk = () => void window.dispatchEvent(new Event(TOGGLE_EVENT));

/* He is taking the visitor out of a story, to a section of the page. */
export const LEAVE_STORY_EVENT = "ask:leave-story";
const openStory = () => document.querySelector<HTMLDialogElement>("dialog.story-window[open]");

/* Aris asks the page to open a case study. The home page's story window
   listens, cancels the event and opens it; where nothing does, the chat goes
   to the case study's own page. */
export const OPEN_CASE_EVENT = "ask:open-case";

/* Aris on the hero's chat box, where the docked cloud doesn't take his place:
   on phones and under reduced motion (see dock.tsx). */
export function HeroCloud() {
  return (
    <button
      type="button"
      aria-label="Ask Aris, Agrim's AI assistant"
      aria-controls="ask-agrim"
      onClick={toggleAsk}
      className="block w-full rounded-full"
    >
      <Cloud live />
    </button>
  );
}

const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform);

/* The hero's line to Aris, with him at the start of it. A chip or a typed
   question opens the chat window, which grows out of the line. */
export function AskCard() {
  const [text, setText] = useState("");
  const mac = useSyncExternalStore(never, isMac, () => true);
  const from = useRef(0);

  // A phone's keyboard would cover this box, and the page can't scroll to it.
  // The chat window makes room for the keyboard, so a tap here types there.
  // All in the one tap, or an iPhone keeps its keyboard down.
  function typeInChat(e: React.TouchEvent<HTMLInputElement>) {
    if (!window.matchMedia(COVERS_PAGE).matches || Math.abs(e.changedTouches[0].clientY - from.current) > 10) return;
    e.preventDefault();
    flushSync(() => openAsk());
    document.querySelector<HTMLInputElement>("#ask-agrim .chat-input")?.focus({ preventScroll: true });
  }

  return (
    <div className="ask-card">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          openAsk(text);
          setText("");
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onTouchStart={(e) => {
            from.current = e.touches[0].clientY;
          }}
          onTouchEnd={typeInChat}
          placeholder="Ask Aris about my work"
          aria-label="Ask about Agrim"
          maxLength={500}
          className="chat-input"
        />
        <kbd aria-hidden>{mac ? "⌘ K" : "Ctrl K"}</kbd>
        <button type="submit" aria-label="Send message">
          <ArrowUp aria-hidden />
        </button>
      </form>
      <div className="ask-chips">
        {OPENERS.map((opener) => (
          <button key={opener.q} type="button" onClick={() => openAsk(opener)}>
            {opener.q}
          </button>
        ))}
      </div>
    </div>
  );
}

/* The chat window and its button, the docked cloud. `heroId` names the hero,
   where the cloud starts (see dock.tsx); without one it is docked from the
   start. */
export function AskAgrim({ heroId }: { heroId?: string }) {
  const router = useRouter();
  const goTo = useGoTo();
  const { id: seen } = useView();
  // A story is a dialog, which nothing outside it can be reached from, so
  // there the window is put inside it.
  const [host, setHost] = useState<HTMLDialogElement | null>(null);
  const [story, setStory] = useState<string>();
  const section = !story ? seen : ON_SECTION[`p-${story}`] ? `p-${story}` : null;
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([INTRO_MESSAGE]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  // The last question failed: Aris says it is taking a break.
  const [failed, setFailed] = useState(false);
  const [big, setBig] = useState(false);
  // The written answer the page is dimmed around.
  const [spot, setSpot] = useState<{ written: Written; target: Element } | null>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dockRef = useRef<HTMLButtonElement>(null);
  // Where focus goes back to when the window closes: whatever opened it.
  const returnTo = useRef<HTMLElement | null>(null);
  // Read by the handlers, which can run before a render catches up.
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    if (!host) return;
    const gone = () => {
      setOpen(false);
      setHost(null);
      setStory(undefined);
    };
    host.addEventListener("close", gone);
    return () => host.removeEventListener("close", gone);
  }, [host]);

  function show() {
    const within = openStory();
    if (openRef.current && within === host) return;
    setHost(within);
    setStory(within?.querySelector<HTMLElement>("[data-story]")?.dataset.story);
    const from = document.activeElement;
    returnTo.current = from instanceof HTMLElement && from !== document.body ? from : dockRef.current;
    setSpot(null);
    // Which way it opens has to be known before it is on screen.
    const box = within ? null : document.getElementById("ask-card");
    windowRef.current?.toggleAttribute("data-hero", Boolean(box && window.scrollY < DOCK_PX / 2));
    if (box) windowRef.current?.style.setProperty("--box", `${box.offsetHeight}px`);
    setOpen(true);
  }

  const focusChat = () => (isTouch() ? windowRef : inputRef).current?.focus({ preventScroll: true });

  // Left to focus the box itself, Safari on an iPhone scrolls the page to make
  // room for the keyboard, though this window makes its own.
  function focusInPlace(e: React.TouchEvent<HTMLInputElement>) {
    if (document.activeElement === e.currentTarget) return;
    e.preventDefault();
    e.currentTarget.focus({ preventScroll: true });
  }

  function close() {
    if (!openRef.current) return;
    setOpen(false);
    // A frame later, once the window has gone, so focus lands on the page.
    requestAnimationFrame(() => returnTo.current?.focus());
  }

  // Opened by the hero card, the menu, the cloud, or Cmd/Ctrl+K, which also
  // closes it again.
  const toggle = () => (openRef.current && openStory() === host ? close() : show());
  const onOpenEvent = useEffectEvent((first?: string | Written) => {
    show();
    if (typeof first === "string") sendMessage(first);
    else if (first) sayWritten(first);
  });
  const onToggleEvent = useEffectEvent(toggle);
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "k") return;
    // Ctrl+K in a text field is "delete to end of line" on macOS; leave it be.
    // Cmd+K has no such meaning, so it still works from the chat's own input.
    const target = e.target as HTMLElement;
    const inField = target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
    if (inField && !e.metaKey) return;
    e.preventDefault();
    toggle();
  });
  // Before the first paint after React starts, so no press falls in between.
  useLayoutEffect(() => {
    const open = (e: Event) => onOpenEvent((e as CustomEvent<string | Written | undefined>).detail);
    const flip = () => onToggleEvent();
    const key = (e: KeyboardEvent) => onKey(e);
    window.addEventListener(OPEN_EVENT, open);
    window.addEventListener(TOGGLE_EVENT, flip);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener(OPEN_EVENT, open);
      window.removeEventListener(TOGGLE_EVENT, flip);
      window.removeEventListener("keydown", key);
    };
  }, []);

  // The latest question goes to the top, so its answer reads from the start.
  useEffect(() => {
    const log = scrollRef.current;
    const asked = [...(log?.querySelectorAll<HTMLElement>("[data-asked]") ?? [])].at(-1);
    if (asked) log!.scrollTo({ top: asked.offsetTop - 16, behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    if (open) focusChat();
  }, [open, host]);

  // The window opens above Aris: over the chat box while he is in the hero,
  // then above the corner. A phone's keyboard covers the page without resizing
  // it, so while it is up the window fits what is left.
  useLayoutEffect(() => {
    const win = windowRef.current;
    if (!open || !win) return;
    const seen = window.visualViewport;
    const place = () => {
      // On the first screen the window stands exactly where the ask box does.
      const box = document.getElementById("ask-card");
      const cloud = document.getElementById("hero-cloud");
      const inHero = !host && box && cloud && window.scrollY < DOCK_PX / 2;
      win.toggleAttribute("data-hero", Boolean(inHero));
      if (inHero) {
        const { offsetHeight } = box;
        const { bottom, right, width } = box.parentElement!.getBoundingClientRect();
        win.style.setProperty("--side", `${document.documentElement.clientWidth - right}px`);
        win.style.setProperty("--wide", `${width}px`);
        win.style.setProperty("--above", `${Math.max(12, window.innerHeight - bottom)}px`);
        win.style.setProperty("--box", `${offsetHeight}px`);
        document.documentElement.style.setProperty("--ride", `${offsetHeight - win.offsetHeight}px`);
      } else {
        for (const name of ["--above", "--side", "--wide"]) win.style.setProperty(name, "");
        document.documentElement.style.removeProperty("--ride");
      }
      if (!seen) return;
      win.toggleAttribute("data-keyboard", seen.scale < 1.05 && window.innerHeight - seen.height > 120);
      win.style.setProperty("--seen-top", `${seen.offsetTop}px`);
      win.style.setProperty("--seen-height", `${seen.height}px`);
    };
    place();
    window.addEventListener("scroll", place, { passive: true });
    window.addEventListener("resize", place, { passive: true });
    seen?.addEventListener("resize", place);
    seen?.addEventListener("scroll", place);
    return () => {
      document.documentElement.style.removeProperty("--ride");
      window.removeEventListener("scroll", place);
      window.removeEventListener("resize", place);
      seen?.removeEventListener("resize", place);
      seen?.removeEventListener("scroll", place);
    };
  }, [open, big, host]);

  function sayWritten(written: Written) {
    if (loading) return;
    focusChat();
    setFailed(false);
    setMessages((prev) => [
      ...prev,
      { role: "user", content: written.q },
      {
        role: "assistant",
        content: written.a,
        how: WRITTEN_HOW,
        written,
        canPoint: Boolean(!story && written.point && section && document.querySelector(`#${section} ${written.point}`)?.checkVisibility()),
        section,
      },
    ]);
  }

  // Closes the chat and dims the page around what an answer is about. In a
  // section told sideways that can be on a panel turned away.
  function pointOut(written: Written) {
    if (!section) return;
    let target = targetOf(section, written);
    if (!target) {
      jumpTo(section);
      target = targetOf(section, written);
    }
    if (!target) return;
    setOpen(false);
    setSpot({ written, target });
  }

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    // A suggested question unmounts and the send button disables once this
    // runs, so move focus to the input rather than letting it drop to <body>.
    focusChat();

    const nextMessages: Message[] = [...messages, { role: "user", content: trimmed }];
    setMessages(nextMessages);
    setInput("");
    setFailed(false);
    setLoading(true);

    // Any failure, whatever the cause (out of credits, rate limited, the
    // server down, no connection): the question and any half-answer come
    // out of the log, the question goes back in the box, and Aris says it
    // is taking a break. The details stay in the server's log.
    const fail = () => {
      setMessages((prev) => (prev.at(-1)?.role === "assistant" ? prev.slice(0, -2) : prev.slice(0, -1)));
      setInput(trimmed);
      setFailed(true);
    };

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          // Send prior turns (excluding the static intro) so follow-up
          // questions have context, capped to keep payloads small.
          history: nextMessages.slice(1, -1).slice(-12).map(({ role, content }) => ({ role, content })),
          ...(section && { section }),
        }),
      });

      if (!res.ok || !res.body) return fail();

      setMessages((prev) => [...prev, { role: "assistant", content: "" }]);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let received = "";
      let openSlug: string | undefined;
      let showSection: string | undefined;
      const addToAnswer = (more: Partial<Message>) =>
        setMessages((prev) => [...prev.slice(0, -1), { ...prev.at(-1)!, ...more }]);

      // One JSON event a line: text, reset, action or how (see lib/aris-tools.ts).
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          let event;
          try {
            event = JSON.parse(line);
          } catch {
            continue;
          }
          if (event?.type === "text" && typeof event.text === "string") {
            received += event.text;
            addToAnswer({ content: received });
          } else if (event?.type === "reset") {
            received = "";
            addToAnswer({ content: "" });
          } else if (event?.type === "action" && event.action === "open") {
            // Only a listed project's own page on this site; anything else
            // is dropped here and never navigated to.
            openSlug = slugFromCaseStudyUrl(event.url, window.location.origin) ?? openSlug;
          } else if (event?.type === "action" && event.action === "show") {
            showSection = listedSection(event.section)?.id ?? showSection;
          } else if (event?.type === "action" && event.action === "draft") {
            const topic = emailTopic(event.topic);
            if (topic !== null) addToAnswer({ draft: topic });
          } else if (event?.type === "how" && isHow(event)) {
            addToAnswer({ how: event });
          }
        }
      }
      if (!received.trim()) return fail();
      if (openSlug) {
        const opened = !window.dispatchEvent(new CustomEvent(OPEN_CASE_EVENT, { detail: openSlug, cancelable: true }));
        if (!opened) router.push(caseStudyPath(openSlug));
      } else if (showSection) {
        const leaving = openStory();
        goTo(showSection, {
          before: () => {
            if (window.matchMedia(COVERS_PAGE).matches || leaving) setOpen(false);
            if (!leaving) return;
            // The story's address gives way to the page's own.
            window.history.replaceState(null, "", "/");
            window.dispatchEvent(new Event(LEAVE_STORY_EVENT));
          },
          replace: Boolean(leaving),
        });
      }
    } catch {
      fail();
    } finally {
      setLoading(false);
    }
  }

  // While a request is in flight, show the typing dots until the streaming
  // assistant bubble has received its first token.
  const lastMessage = messages[messages.length - 1];
  const waitingForFirstToken =
    lastMessage?.role !== "assistant" || lastMessage.content === "";
  // The cloud thinks while the request waits for its first token, and
  // answers while the tokens stream in.
  const mood = !loading ? "idle" : waitingForFirstToken ? "thinking" : "answering";

  const offers = offersFor(section, story).filter(
    (offer) => !messages.some((m) => m.written?.q === offer.q && m.section === section),
  );

  /* A small window, not a modal: no backdrop, no scroll lock and no focus
     trap, so the page stays usable behind it. */
  const chat = (
    <div
      ref={windowRef}
      tabIndex={-1}
      data-big={big || undefined}
      id="ask-agrim"
      role="dialog"
      aria-modal="false"
      aria-labelledby="ask-agrim-title"
      hidden={!open}
      // A wheel over the conversation scrolls the conversation.
      data-own-scroll
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          // Or the story it is in would close with it.
          e.preventDefault();
          e.stopPropagation();
          close();
        }
      }}
      className="chat-window"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-2.5 border-b border-hairline px-4 py-3 md:py-3.5">
          <div className="min-w-0 flex-1">
            <p id="ask-agrim-title" className="font-display text-[17px] font-bold leading-tight">
              Aris
            </p>
            <p className="text-[14px] leading-snug text-ink-muted">
              Agrim&apos;s AI assistant
            </p>
          </div>
          {[
            { name: "Make the chat bigger", icon: big ? Minimize2 : Maximize2, press: () => setBig(!big), pressed: big },
            { name: "Minimise the chat", icon: Minus, press: close },
          ].map(({ name, icon: Icon, press, pressed }) => (
            <button
              key={name}
              type="button"
              onClick={press}
              aria-label={name}
              aria-pressed={pressed}
              className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-ink/10 hover:text-ink"
            >
              <Icon className="size-[18px]" aria-hidden />
            </button>
          ))}
        </div>

        <div
          ref={scrollRef}
          className="chat-scroll thin-scroll relative flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-4"
        >
          <div role="log" aria-live="polite" aria-busy={loading} className="flex flex-col gap-3">
          {messages.map((m, i) => {
            // The streaming assistant bubble is empty until the first token
            // arrives; the typing dots stand in for it until then.
            if (m.role === "assistant" && m.content === "") return null;
            if (m.role === "user") {
              return (
                <p
                  key={i}
                  data-asked
                  className="max-w-[88%] self-end break-words rounded-[18px_18px_6px_18px] bg-accent px-3.5 py-2.5 text-[15px] font-medium leading-relaxed text-paper"
                >
                  {m.content}
                </p>
              );
            }
            return (
              <div key={i} className="flex flex-col items-start gap-2">
                <div className="max-w-[92%] break-words rounded-[18px_18px_18px_6px] bg-surface-raised px-3.5 py-2.5 text-[15px] leading-relaxed text-[#E4E1DB]">
                  {renderMessageContent(m.content)}
                </div>
                {m.draft !== undefined && <EmailDraft topic={m.draft} />}
                {m.canPoint && m.section === section && (
                  <button type="button" onClick={() => pointOut(m.written!)} className="chat-chip">
                    Point it out
                  </button>
                )}
                {m.how && <HowIGotThis how={m.how} />}
              </div>
            );
          })}

          {loading && waitingForFirstToken && (
            <div
              className="flex items-center gap-1.5 self-start rounded-[18px_18px_18px_6px] bg-surface-raised px-4 py-3.5"
              aria-hidden
            >
              <span className="size-1.5 rounded-full bg-ink-faint animate-bounce motion-reduce:animate-none [animation-delay:-0.3s]" />
              <span className="size-1.5 rounded-full bg-ink-faint animate-bounce motion-reduce:animate-none [animation-delay:-0.15s]" />
              <span className="size-1.5 rounded-full bg-ink-faint animate-bounce motion-reduce:animate-none" />
            </div>
          )}

          {failed && (
            <p
              role="alert"
              className="max-w-[88%] self-start rounded-[18px_18px_18px_6px] bg-surface-raised px-3.5 py-2.5 text-[15px] leading-relaxed text-[#E4E1DB]"
            >
              Aris is taking a break right now. You can reach Agrim directly at{" "}
              <a href="mailto:agrimsh22@gmail.com" className="font-medium text-accent-soft underline underline-offset-2">
                agrimsh22@gmail.com
              </a>
              .
            </p>
          )}
          </div>
          {!loading && offers.length > 0 && (
            <div role="group" aria-label="Questions to ask" className="flex flex-wrap gap-2 pt-1">
              {offers.map((offer) => (
                <button key={offer.q} type="button" onClick={() => sayWritten(offer)} className="chat-chip">
                  {offer.q}
                </button>
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="mx-4 mb-4 flex h-[54px] shrink-0 items-center gap-2.5 rounded-[14px] border border-ink/15 bg-paper pl-4 pr-1.5 transition-colors focus-within:border-accent"
        >
          <input
            ref={inputRef}
            onTouchEnd={focusInPlace}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question..."
            aria-label="Ask a question"
            maxLength={500}
            // readOnly rather than disabled: a disabled input drops keyboard
            // focus to <body> mid-conversation.
            readOnly={loading}
            className="chat-input min-w-0 flex-1 bg-transparent text-base text-ink placeholder:text-ink-faint read-only:opacity-50"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Send message"
            className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent text-paper transition-opacity disabled:opacity-40"
          >
            <ArrowUp className="size-5" aria-hidden />
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <>
      <Dock
        heroId={heroId}
        open={open}
        mood={mood}
        answering={Boolean(spot)}
        onClick={toggle}
        onAnswer={setSpot}
        buttonRef={dockRef}
      />
      {spot && (
        <Spotlight
          {...spot}
          onClose={() => {
            setSpot(null);
            dockRef.current?.focus({ preventScroll: true });
          }}
          onMore={show}
        />
      )}
      {host ? createPortal(chat, host) : chat}
    </>
  );
}
