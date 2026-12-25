import { NextRequest, NextResponse } from "next/server";
import { askAris } from "@/lib/aris.ts";
import { logError } from "@/lib/aris-tools.ts";
import { isAllowedOrigin, parseChat, readBody } from "@/lib/chat-request";

// Per-IP rate limit, to stop one visitor burning API credits. The window
// slides: each message counts for ten minutes after it is sent.
// In memory, so each server instance counts on its own and a cold
// start forgets; a Vercel Firewall rate-limit rule on /api/chat is the upgrade
// if abuse ever gets past it. The monthly spend limit in the Claude Console is
// the hard backstop.
const RATE_LIMIT_WINDOW_MS = 10 * 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const requestLog = new Map<string, number[]>();

// Seconds until this IP may send again, or 0 if this message is allowed.
function rateLimitWait(ip: string): number {
  const now = Date.now();
  const recent = (t: number) => now - t < RATE_LIMIT_WINDOW_MS;
  for (const [key, times] of requestLog) {
    if (!times.some(recent)) requestLog.delete(key);
  }
  const timestamps = (requestLog.get(ip) ?? []).filter(recent);
  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    return Math.ceil((timestamps[0] + RATE_LIMIT_WINDOW_MS - now) / 1000);
  }
  requestLog.set(ip, [...timestamps, now]);
  return 0;
}

export async function POST(req: NextRequest) {
  if (!isAllowedOrigin(req.headers.get("origin"))) {
    return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const wait = rateLimitWait(ip);
  if (wait) {
    const minutes = Math.ceil(wait / 60);
    return NextResponse.json(
      {
        error: `That's a lot of questions in a short time, so I'm taking a breather. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}, or email Agrim at agrimsh22@gmail.com.`,
      },
      { status: 429, headers: { "Retry-After": String(wait) } }
    );
  }

  let raw: string | null;
  try {
    raw = await readBody(req);
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  if (raw === null) {
    return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  }
  const chat = parseChat(raw);
  if ("error" in chat) {
    return NextResponse.json({ error: chat.error }, { status: 400 });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Assistant is not configured." },
      { status: 500 }
    );
  }

  try {
    const stream = await askAris(apiKey, chat);

    if (!stream) {
      return NextResponse.json(
        { error: "The assistant is having trouble responding right now." },
        { status: 502 }
      );
    }

    // Events for the browser, one JSON object a line (see lib/aris-tools.ts).
    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    logError("Chat route error", err, apiKey);
    return NextResponse.json(
      { error: "Something went wrong reaching the assistant." },
      { status: 500 }
    );
  }
}
