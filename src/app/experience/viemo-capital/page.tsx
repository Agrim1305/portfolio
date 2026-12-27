import type { Metadata } from "next";
import { Nav } from "@/components/nav";
import { Footer } from "@/components/footer";
import { AskAgrim } from "@/components/ask-agrim";
import { StoryOf } from "@/components/story";
import { roles } from "@/lib/experience";
import { VIEMO_PATH } from "@/lib/sections";

const { org, role, telling } = roles.find((r) => r.id === "internship")!;
const title = `${org}, ${role} | Agrim Sharma`;
const description = telling!.about;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: VIEMO_PATH },
  openGraph: {
    title,
    description,
    url: VIEMO_PATH,
    siteName: "Agrim Sharma",
    locale: "en_AU",
    type: "article",
    images: "/opengraph-image",
  },
  twitter: { card: "summary_large_image", title, description, images: "/twitter-image" },
};

/* The internship's story as a page, for a new tab, a search engine or a visit
   without JavaScript. On the home page it opens in a window. */
export default function ViemoPage() {
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to the main content
      </a>
      <Nav />
      <main id="main" className="story-page">
        <StoryOf id="internship" level={1} />
      </main>
      <Footer />
      <AskAgrim />
    </>
  );
}
