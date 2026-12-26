/* A small passkey sign-in with real signatures (WebCrypto, ECDSA P-256): the
   key that signs, and the server that checks. It makes the same five checks
   as MetaPlay, on a message short enough to read. */

export const CHECKS = [
  "New, and never used before",
  "From the real address",
  "A person touched the key",
  "The signature fits",
  "The key has counted up",
];
const SIGNATURE_CHECK = 3;

/** What each check says when it is the one that refuses. */
export const REFUSALS = [
  "This sign-in was already used, or never asked for. It is dead.",
  "The key wrote down the address it saw. It was not the real one.",
  "Nobody touched the key, so it could be a program.",
  "Something changed after it was signed, so the signature no longer fits.",
  "The copy is behind the real key.",
];

export type Attack = "none" | "replay" | "fake-site" | "changed" | "copied-key" | "no-person";
export type Signed = { text: string; signature: ArrayBuffer };
/** `refusedBy` is the check that decided it, or null when the visitor is in. */
export type Verdict = { passed: boolean[]; refusedBy: number | null; readable: boolean };

const SITE = "https://metaplay";
const FAKE_SITE = "https://metaplay-login";
const ALGORITHM = { name: "ECDSA", namedCurve: "P-256", hash: "SHA-256" };

export const toHex = (bytes: ArrayBuffer | Uint8Array) =>
  [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");

function parse(text: string): Record<string, unknown> | null {
  try {
    const value = JSON.parse(text);
    return value && typeof value === "object" ? value : null;
  } catch {
    return null;
  }
}

export async function createSignIn() {
  const keys = await crypto.subtle.generateKey(ALGORITHM, false, ["sign", "verify"]);
  // What the server remembers: the challenges it is waiting for, and the
  // highest count it has accepted from this key.
  const waiting = new Set<string>();
  let accepted = 4;
  let counter = accepted;

  /** Asks for a challenge and signs it, the way each attacker would. */
  async function sign(attack: Attack): Promise<Signed> {
    const challenge = toHex(crypto.getRandomValues(new Uint8Array(4)));
    const message = {
      challenge,
      site: attack === "fake-site" ? FAKE_SITE : SITE,
      touched: attack !== "no-person",
      counter: attack === "copied-key" ? accepted : ++counter,
    };
    // One field a line, with no indent: it has to fit a phone.
    const text = JSON.stringify(message, null, 1).replaceAll("\n ", "\n");
    const signature = await crypto.subtle.sign(ALGORITHM, keys.privateKey, new TextEncoder().encode(text));
    // A replayed sign-in brings a challenge the server has already used up.
    waiting.clear();
    if (attack !== "replay") waiting.add(challenge);
    if (attack !== "changed") return { text, signature };
    return { text: text.replace(`"counter": ${counter}`, `"counter": ${counter + 1}`), signature };
  }

  async function check(text: string, signature: ArrayBuffer): Promise<Verdict> {
    const fits = await crypto.subtle.verify(ALGORITHM, keys.publicKey, signature, new TextEncoder().encode(text));
    // Nothing below waits, so two tries at once cannot both use a challenge.
    const message = parse(text);
    const challenge = String(message?.challenge);
    const count = Number(message?.counter);
    const passed = [
      waiting.has(challenge),
      message?.site === SITE,
      message?.touched === true,
      fits,
      count > accepted,
    ];
    if (passed.every(Boolean)) {
      waiting.delete(challenge);
      accepted = count;
      return { passed, refusedBy: null, readable: true };
    }
    // With a broken signature nothing else in the message can be believed.
    return { passed, refusedBy: fits ? passed.indexOf(false) : SIGNATURE_CHECK, readable: message !== null };
  }

  return { sign, check };
}
