/* Which addresses in Aris's answers can be clicked: the ones on this site, and
   the ones it already links to. A look-alike never can. */

import assert from "node:assert/strict";
import { test } from "node:test";
import { GITHUB_URL, LINKEDIN_URL, trustedUrl } from "../src/lib/links.ts";
import { projects } from "../src/lib/projects.ts";

test("this site, and the links already on it, can be clicked", () => {
  for (const url of [
    "https://agrimsharma.com",
    "https://agrimsharma.com/resume.pdf",
    "https://agrimsharma.com/projects/metaplay",
    "https://agrimsharma.com/#contact",
    GITHUB_URL,
    LINKEDIN_URL,
    "https://arstennisacademy.com.au",
    ...projects.flatMap((p) => p.links.map((l) => l.url)),
  ])
    assert.equal(trustedUrl(url), new URL(url).href, url);
});

test("anything else stays plain text, look-alikes included", () => {
  for (const url of [
    "https://evil.example",
    "http://agrimsharma.com",
    "https://agrimsharma.com.evil.example",
    "https://agrimsharma.com@evil.example",
    "https://agrimsharma.com:pass@evil.example/resume.pdf",
    "https://someone@agrimsharma.com",
    "https://evil.example/https://agrimsharma.com",
    "https://evil.example\\@agrimsharma.com",
    "https://www.agrimsharma.com",
    "https://agrimsharma.com:8443",
    "https://agrimsharma.co",
    "https://agrim-sharma.com",
    "https://notagrimsharma.com",
    // A Cyrillic "а" for the first letter.
    "https://\u0430grimsharma.com",
    "https://github.com/Agrim1305x",
    "https://github.com/Agrim1305/not-a-project",
    "https://github.com/Agrim1305?next=https://evil.example",
    "https://github.com/someone-else",
    "https://github.com.evil.example/Agrim1305",
    "https://www.linkedin.com/in/agrim-sharma-821788303/",
    "https://arstennisacademy.com.au.evil.example",
    "https://arstennisacademy.com",
    "https://",
    "javascript:alert(1)",
  ])
    assert.equal(trustedUrl(url), null, url);
});
