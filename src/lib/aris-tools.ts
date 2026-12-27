/* Aris's tools and the loop that runs them (see docs/aris-tool-calling.md).
   The model chooses a tool; this file checks the input against the site's own
   projects and sections, runs it, and tells the browser what to do.

   The response to the browser is newline-delimited JSON, one event a line:

     {"type":"text","text":"..."}    a piece of the answer, as it arrives
     {"type":"reset"}                drop the text so far: it led into a tool
                                     call, and the real answer follows
     {"type":"action","action":"open","url":"/projects/<slug>"}
     {"type":"action","action":"show","section":"<section id>"}
     {"type":"action","action":"draft","topic":"<a few plain words>"}
     {"type":"how","job":"...","read":"...","used":"...","limit":"..."}
                                     last, and only if the answer got there:
                                     what happened here, in this file's words

   The model's words only ever travel inside a text event's JSON string, so
   nothing it writes can pass for an action. The one exception is an email's
   topic, which is checked here and again in the browser. */

import { caseStudyPath, getProject, projectAsKnowledge, projects } from "./projects.ts";
import { sections, type Section } from "./sections.ts";

export const MAX_TOOL_STEPS = 3;

export const DECLINED = "I can't help with that one. You can ask me about Agrim's work, or email him at agrimsh22@gmail.com.";
export const CUT_SHORT = "That answer was cut short. Ask me to continue and I'll give you the rest.";

const slugInput = {
  type: "object",
  properties: {
    slug: {
      type: "string",
      enum: projects.map((p) => p.slug),
      description: "The project's slug, exactly as listed.",
    },
  },
  required: ["slug"],
  additionalProperties: false,
};

export const TOOLS = [
  {
    name: "get_project",
    description:
      "Look up one of Agrim's listed projects and get its summary: status, role, stack, links, situation, task, actions and result. Use it when the visitor asks about a specific project and you want its details in front of you. It changes nothing on the visitor's screen.",
    input_schema: slugInput,
  },
  {
    name: "open_case_study",
    description:
      "Open a project's case study on the visitor's screen. Use it only when the visitor explicitly asks to see, open, show or go to a project or its case study. Never use it for a question about a project, and never for anything that is not one of the listed projects. It returns the action the site performed; if it returns an error, nothing was opened.",
    input_schema: slugInput,
  },
  {
    name: "show_section",
    description:
      "Move the visitor's page to one of its sections. Use it only when the visitor asks to see, show or go to a part of the site, such as his experience, certifications or contact details. For a project's full story use open_case_study instead. Never use it for a question you can answer in words. If it returns an error, the page did not move.",
    input_schema: {
      type: "object",
      properties: {
        section: {
          type: "string",
          enum: sections.map((s) => s.id),
          description: `The section's id, exactly as listed: ${sections.map((s) => `${s.id} is ${s.label}`).join(", ")}.`,
        },
      },
      required: ["section"],
      additionalProperties: false,
    },
  },
  {
    name: "draft_email",
    description:
      "Put a short draft email to Agrim on the visitor's screen. Use it only when the visitor asks to email, contact, interview or hire him, or to write to him. It sends nothing: the visitor reads it, changes it and sends it from their own mail app.",
    input_schema: {
      type: "object",
      properties: {
        topic: {
          type: "string",
          description:
            "What the visitor wants to talk about, in at most ten plain words that finish the sentence 'I would like to talk about'. Letters, numbers and spaces only, with no links or addresses. Leave it empty if they did not say.",
        },
      },
      required: ["topic"],
      additionalProperties: false,
    },
  },
];

/* The section with exactly this id, or undefined. */
export const listedSection = (id: unknown): Section | undefined => sections.find((s) => s.id === id);

/* A draft's topic if it is a few plain words, or null. The rest of the email
   is written here, so this is all the model can put in it. Nothing that could
   be a link, an address, a second line or a mail header gets through. */
export const emailTopic = (topic: unknown): string | null =>
  typeof topic === "string" && /^[\p{L}\p{M}\p{N} ,'&+#()-]{0,90}$/u.test(topic) ? topic.trim() : null;

export const EMAIL = "agrimsh22@gmail.com";
export const emailDraft = (topic: string) =>
  `Hi Agrim,\n\nI found your portfolio and would like to talk${topic && ` about ${topic}`}.\n\nWhen are you free this week?`;

type Action =
  | { action: "open"; url: string }
  | { action: "show"; section: string }
  | { action: "draft"; topic: string };

type ToolOutcome = {
  content: string;
  is_error?: true;
  action?: Action;
  /** What it did, for "How I got this". */
  did?: string;
};

/* Runs one tool call. Its input must be on the list for that tool; anything
   else is an error result for the model to read, never an exception. */
export function runTool(name: string, input: unknown): ToolOutcome {
  const { slug, section: id, topic } = (input ?? {}) as Record<string, unknown>;
  if (name === "get_project" || name === "open_case_study") {
    const project = typeof slug === "string" ? getProject(slug) : undefined;
    if (!project) return { content: "Unknown project. Use one of the listed slugs.", is_error: true };
    if (name === "get_project") return { content: projectAsKnowledge(project), did: `looked up ${project.title}` };
    // Built here from the site's own data, never from the model's text.
    const action = { action: "open" as const, url: caseStudyPath(project.slug) };
    return { content: JSON.stringify(action), action, did: `asked the page to open ${project.title}` };
  }
  if (name === "show_section") {
    const section = listedSection(id);
    if (!section) return { content: "Unknown section. Use one of the listed ids.", is_error: true };
    const action = { action: "show" as const, section: section.id };
    return { content: JSON.stringify(action), action, did: `asked the page to show ${section.label}` };
  }
  if (name === "draft_email") {
    const checked = emailTopic(topic);
    if (checked === null) return { content: "Use a few plain words, with no links, addresses or symbols.", is_error: true };
    return {
      content: "A draft is on the visitor's screen for them to read, change and send. Nothing has been sent.",
      action: { action: "draft", topic: checked },
      did: "put a draft email in front of you",
    };
  }
  return { content: "Unknown tool.", is_error: true };
}

/* What a tool call was about, for the log. An email's topic can echo the
   visitor's message, so it is left out; the rest is the model's, so it is
   quoted and cut short. */
function subject(name: string, input: unknown) {
  if (name === "draft_email") return "";
  const key = name === "show_section" ? "section" : "slug";
  return ` ${key}=${JSON.stringify(String((input as Record<string, unknown>)[key]).slice(0, 60))}`;
}

/* "How I got this": what this answer really took, from the calls that were
   run. No word of it is the model's. */
function howItWent(
  { did, refused, cutShort, capped }: { did: ToolOutcome[]; refused: number; cutShort: boolean; capped: boolean },
  earlier: number,
  section?: Section,
) {
  const has = (action: Action["action"]) => did.some((d) => d.action?.action === action);
  const job = has("draft")
    ? "Draft an email"
    : has("open")
      ? "Open a case study"
      : has("show")
        ? "Show you a section"
        : "Answer your question";
  const read = [
    "Agrim's notes, which are one file",
    earlier && `${earlier} earlier messages of this chat`,
    section && `the name of the section you were on, ${section.label}`,
  ].filter(Boolean);
  const used = did.map((d) => d.did);
  if (refused) used.push(`tried ${refused === 1 ? "something" : `${refused} things`} off my list, and the site refused`);
  const limit = [
    "I am told to use only those notes. That is a rule, not a guarantee.",
    has("draft") && "I cannot send an email. Only you can.",
    capped && `I had used all ${MAX_TOOL_STEPS} rounds of tools I get.`,
    cutShort && "This answer hit my length limit.",
  ].filter(Boolean);
  const sentence = (parts: unknown[]) => {
    const text = parts.join("; ");
    return text[0].toUpperCase() + text.slice(1) + ".";
  };
  return { type: "how", job, read: sentence(read), used: used.length ? sentence(used) : "No tools.", limit: limit.join(" ") };
}

/* Logs a failure for the server's log: the message only, never the request,
   and the API key redacted in case anything ever echoes it. */
export function logError(label: string, detail: unknown, apiKey: string) {
  const text = detail instanceof Error ? `${detail.name}: ${detail.message}` : String(detail);
  console.error(`${label}: ${text.replaceAll(apiKey, "[redacted]")}`);
}

/* The prompt bans dashes and **bold**, and the model still writes them, so
   they are taken out of the answer here. Text arrives in pieces, so a trailing
   run of spaces, dashes or asterisks waits for what follows it; everything
   else goes straight on. One cleaner per model turn: `flush` gives back
   whatever is still waiting when the turn ends. */
export function textCleaner() {
  let held = "";
  let last = ""; // the character already sent just before `held`

  function clean(text: string) {
    const cleaned = (last + text)
      .replaceAll("**", "") // a single * stays: A* is an algorithm
      .replace(/(?<=\d)[ \t]*–[ \t]*(?=\d)/g, " to ")
      .replace(/[ \t]*—[ \t—]*|(?<=\S)[ \t]+–[ \t]+/g, ", ")
      .replaceAll("–", "-")
      .slice(last.length);
    last = text.at(-1) ?? last;
    return cleaned;
  }

  return {
    push(text: string) {
      held += text;
      const ready = held.replace(/[ \t*–—]+$/, "");
      held = held.slice(ready.length);
      return clean(ready);
    },
    flush() {
      const rest = clean(held);
      held = "";
      return rest;
    },
  };
}

type TextBlock = { type: "text"; text: string };
type ToolUseBlock = { type: "tool_use"; id: string; name: string; input: unknown };
/* What the model thought. The text arrives empty, but the signed block has to go
   back untouched with a tool's result. */
type ThinkingBlock = { type: "thinking"; thinking: string; signature: string } | { type: "redacted_thinking"; data: string };
type Message = { role: "user" | "assistant"; content: string | object[] };

/* Reads one streamed model turn: text goes to `onText` as it arrives, tool
   calls are collected, and the turn's blocks come back whole. */
async function readTurn(body: ReadableStream<Uint8Array>, onText: (text: string) => void) {
  const blocks: (TextBlock | ThinkingBlock | (ToolUseBlock & { json: string }))[] = [];
  let stopReason: string | null = null;
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      let event;
      try {
        event = JSON.parse(trimmed.slice(5));
      } catch {
        continue; // keep-alive lines and any non-JSON data frames
      }
      const block = blocks[event.index];
      if (event.type === "content_block_start") {
        const start = event.content_block;
        blocks[event.index] =
          start?.type === "tool_use"
            ? { type: "tool_use", id: start.id, name: start.name, input: {}, json: "" }
            : start?.type === "thinking" || start?.type === "redacted_thinking"
              ? start
              : { type: "text", text: "" };
      } else if (event.type === "content_block_delta" && block) {
        if (block.type === "text" && event.delta?.type === "text_delta" && event.delta.text) {
          block.text += event.delta.text;
          onText(event.delta.text);
        } else if (block.type === "tool_use" && event.delta?.type === "input_json_delta") {
          block.json += event.delta.partial_json ?? "";
        } else if (block.type === "thinking") {
          block.thinking += event.delta?.thinking ?? "";
          block.signature += event.delta?.signature ?? "";
        }
      } else if (event.type === "message_delta") {
        stopReason = event.delta?.stop_reason ?? stopReason;
      } else if (event.type === "error") {
        throw new Error(`Anthropic stream error: ${event.error?.type}`);
      }
    }
  }

  const content: (TextBlock | ThinkingBlock | ToolUseBlock)[] = [];
  for (const block of blocks) {
    if (!block) continue;
    if (block.type === "text") {
      if (block.text) content.push(block);
      continue;
    }
    if (block.type !== "tool_use") {
      content.push(block);
      continue;
    }
    // Malformed input becomes {}, which runTool rejects like any bad slug.
    let input: unknown = {};
    try {
      const parsed = JSON.parse(block.json || "{}");
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) input = parsed;
    } catch {}
    content.push({ type: "tool_use", id: block.id, name: block.name, input });
  }
  return { content, stopReason };
}

/* Answers one visitor message. Returns the event stream for the browser, or
   null if the first call to the model fails (already logged).

   A question that needs no tool is one call, streamed as it arrives. When a
   turn ends in tool calls they are run, their results go back as one user
   turn, and the model is called again, for at most MAX_TOOL_STEPS rounds;
   the call after the last round forbids tools, so it has to answer. */
export async function answer(
  apiKey: string,
  request: { model: string; max_tokens: number; output_config?: { effort: string }; system: string; messages: Message[] },
  section?: Section
): Promise<ReadableStream<Uint8Array> | null> {
  const messages = [...request.messages];

  async function call(final: boolean) {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        ...request,
        messages,
        stream: true,
        // The tools stay on the final call because the conversation now
        // holds tool blocks; tool_choice none is what stops another call.
        tools: TOOLS,
        ...(final && { tool_choice: { type: "none" } }),
      }),
    });
    if (res.ok && res.body) return res.body;
    const errText = await res.text().catch(() => "");
    logError("Anthropic API error", `${res.status} ${errText.slice(0, 500)}`, apiKey);
    return null;
  }

  const first = await call(false);
  if (!first) return null;

  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (event: object) => controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      try {
        let body = first;
        const did: ToolOutcome[] = [];
        let refused = 0;
        for (let step = 1; ; step++) {
          let wroteText = false;
          const cleaner = textCleaner();
          const write = (text: string) => {
            if (!text) return;
            wroteText = true;
            emit({ type: "text", text });
          };
          const turn = await readTurn(body, (text) => write(cleaner.push(text)));
          const calls = turn.content.filter((b) => b.type === "tool_use");
          if (turn.stopReason !== "tool_use" || !calls.length || step > MAX_TOOL_STEPS) {
            if (turn.stopReason === "refusal") {
              // Declined by the provider's own checks, perhaps part way through.
              if (wroteText) emit({ type: "reset" });
              write(DECLINED);
            } else write(cleaner.flush());
            const cutShort = turn.stopReason === "max_tokens";
            if (cutShort) write(`\n\n${CUT_SHORT}`);
            const capped = step > MAX_TOOL_STEPS;
            emit(howItWent({ did, refused, cutShort, capped }, request.messages.length - 1, section));
            break;
          }
          // Anything the cleaner still holds goes the way of the text before it.
          if (wroteText) emit({ type: "reset" });

          const results = calls.map((c) => {
            const outcome = runTool(c.name, c.input);
            if (outcome.is_error) refused++;
            else did.push(outcome);
            // The visitor's message is never logged.
            console.log(
              `Aris tool: ${c.name}${subject(c.name, c.input)} ${outcome.is_error ? "rejected" : "allowed"} step=${step}`
            );
            if (outcome.action) emit({ type: "action", ...outcome.action });
            return {
              type: "tool_result",
              tool_use_id: c.id,
              content: outcome.content,
              ...(outcome.is_error && { is_error: true }),
            };
          });
          messages.push({ role: "assistant", content: turn.content }, { role: "user", content: results });

          const next = await call(step === MAX_TOOL_STEPS);
          if (!next) throw new Error("the model call after a tool step failed");
          body = next;
        }
      } catch (err) {
        logError("Chat stream error", err, apiKey);
        controller.error(err);
        return;
      }
      controller.close();
    },
  });
}
