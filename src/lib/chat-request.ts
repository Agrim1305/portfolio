/* What /api/chat accepts (see app/api/chat/route.ts): who may post, how much,
   and what a valid request holds. */

import { sections, type Section } from "./sections.ts";

const SITE_ORIGIN = "https://agrimsharma.com";
const MAX_BODY_BYTES = 32 * 1024;
const MAX_MESSAGE_LENGTH = 500;
const MAX_HISTORY_ITEM_LENGTH = 4000;
const MAX_HISTORY_LENGTH = 16_000;
const MAX_HISTORY_TURNS = 6; // question and answer pairs kept for context

/* Browsers send Origin with every POST, so one without it is not a visitor.
   On Vercel a deployment also trusts its own two addresses, by exact name: a
   *.vercel.app pattern would match other people's projects. www only
   redirects here, so it never posts. */
export function isAllowedOrigin(origin: string | null, env: Record<string, string | undefined> = process.env) {
  if (!origin) return false;
  if (origin === SITE_ORIGIN) return true;
  if ([env.VERCEL_URL, env.VERCEL_BRANCH_URL].some((host) => host && origin === `https://${host}`)) return true;
  return env.NODE_ENV === "development" && /^http:\/\/localhost(:\d+)?$/.test(origin);
}

/* The body as text, or null once it is over the limit. Content-Length can be
   missing or wrong, so the bytes are counted as they arrive too. */
export async function readBody(req: Request): Promise<string | null> {
  if (Number(req.headers.get("content-length")) > MAX_BODY_BYTES) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

export type ChatMessage = { role: "user" | "assistant"; content: string };

const isChatMessage = (m: unknown): m is ChatMessage => {
  const { role, content } = (m ?? {}) as Partial<ChatMessage>;
  return (role === "user" || role === "assistant") && typeof content === "string";
};

export type Chat = {
  message: string;
  history: ChatMessage[];
  /** The section the visitor is on, from the site's own list. */
  section?: Section;
};

/* The question and what to send with it, or why the request is invalid. A
   section that isn't one of ours is dropped: case study pages have none. */
export function parseChat(raw: string): Chat | { error: string } {
  let body: { message?: unknown; history?: unknown; section?: unknown } | null;
  try {
    body = JSON.parse(raw);
  } catch {
    return { error: "Invalid request." };
  }
  if (typeof body?.message !== "string") return { error: "Invalid request." };

  const message = body.message.trim();
  if (!message) return { error: "Empty message." };
  if (message.length > MAX_MESSAGE_LENGTH) return { error: "Message is too long." };

  const items = (Array.isArray(body.history) ? body.history : []).filter(isChatMessage);
  if (items.some((m) => m.content.length > MAX_HISTORY_ITEM_LENGTH)) return { error: "History is too long." };
  const section = sections.find((s) => s.id === body.section);
  return { message, history: answeredTurns(items), ...(section && { section }) };
}

/* The latest questions that got an answer, oldest first, so the history
   always runs user, assistant, user, assistant. A question whose reply failed
   is dropped, and so are the oldest pairs once the whole is too long. */
function answeredTurns(items: ChatMessage[]): ChatMessage[] {
  const pairs: [ChatMessage, ChatMessage][] = [];
  let question: ChatMessage | null = null;
  for (const { role, content } of items) {
    if (!content.trim()) continue; // the API refuses blank messages
    if (role === "user") {
      question = { role, content };
    } else if (question) {
      pairs.push([question, { role, content }]);
      question = null;
    }
  }

  const kept = pairs.slice(-MAX_HISTORY_TURNS);
  const length = () => kept.flat().reduce((sum, m) => sum + m.content.length, 0);
  while (length() > MAX_HISTORY_LENGTH) kept.shift();
  return kept.flat();
}
