import assert from "node:assert/strict";
import { test } from "node:test";
import { CHECKS, createSignIn, type Attack } from "../src/lib/passkey.ts";

test("a normal sign-in passes all five checks, and the same message is refused the second time", async () => {
  const server = await createSignIn();
  const { text, signature } = await server.sign("none");
  assert.deepEqual(await server.check(text, signature), {
    passed: [true, true, true, true, true],
    refusedBy: null,
    readable: true,
  });
  const again = await server.check(text, signature);
  assert.equal(CHECKS[again.refusedBy!], "New, and never used before");
});

test("two tries at the same moment let only one in", async () => {
  const server = await createSignIn();
  const { text, signature } = await server.sign("none");
  const both = await Promise.all([server.check(text, signature), server.check(text, signature)]);
  assert.equal(both.filter((v) => v.refusedBy === null).length, 1);
});

for (const [attack, check] of [
  ["replay", "New, and never used before"],
  ["fake-site", "From the real address"],
  ["no-person", "A person touched the key"],
  ["changed", "The signature fits"],
  ["copied-key", "The key has counted up"],
] satisfies [Attack, string][]) {
  test(`"${attack}" is refused by "${check}"`, async () => {
    const server = await createSignIn();
    // After a real sign-in, as an attacker would find it.
    const real = await server.sign("none");
    await server.check(real.text, real.signature);
    const { text, signature } = await server.sign(attack);
    const verdict = await server.check(text, signature);
    assert.equal(CHECKS[verdict.refusedBy!], check);
    // Only that check fails: the attack is otherwise a perfect copy.
    assert.equal(verdict.passed.filter((ok) => !ok).length, 1);
  });
}

test("an edited message is refused by the signature check, whatever was edited", async () => {
  const server = await createSignIn();
  for (const edit of [
    (t: string) => t.replace("https://metaplay", "https://elsewhere"),
    (t: string) => t.replace("true", "false"),
    (t: string) => t.replace(/"counter": \d+/, '"counter": 999'),
    (t: string) => t.replace(/"challenge": "\w+"/, '"challenge": "00000000"'),
    (t: string) => `${t} `,
    () => "not a message",
    () => "null",
    () => "",
  ]) {
    const { text, signature } = await server.sign("none");
    const verdict = await server.check(edit(text), signature);
    assert.equal(CHECKS[verdict.refusedBy!], "The signature fits");
    // The server is still waiting, so the untouched message gets in.
    assert.equal((await server.check(text, signature)).refusedBy, null);
  }
});
