import { projects } from "./projects.ts";

export const GITHUB_URL = "https://github.com/Agrim1305";
export const LINKEDIN_URL = "https://www.linkedin.com/in/agrim-sharma-821788302/";

const LISTED = new Set([GITHUB_URL, LINKEDIN_URL, ...projects.flatMap((p) => p.links.map((l) => l.url))].map((url) => new URL(url).href));

/* The address to link to for a URL in Aris's answer, or null to leave it as
   plain text. A visitor can talk a model into writing any address, so only
   this site and the links already listed on it can be clicked. */
export function trustedUrl(text: string) {
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  const ours = url.origin === "https://agrimsharma.com" && !url.username && !url.password;
  return ours || LISTED.has(url.href) ? url.href : null;
}
