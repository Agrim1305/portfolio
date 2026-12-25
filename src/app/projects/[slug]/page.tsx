import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Nav } from "@/components/nav";
import { Footer } from "@/components/footer";
import { AskAgrim } from "@/components/ask-agrim";
import { StoryOf } from "@/components/story";
import { StoryPageLinks } from "@/components/story-page-links";
import { getProject, projects } from "@/lib/projects";

export const dynamicParams = false;

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const project = getProject(slug);
  if (!project) return {};
  const title = `${project.title} | Agrim Sharma`;
  return {
    title,
    description: project.oneLiner,
    alternates: { canonical: `/projects/${project.slug}` },
    openGraph: {
      title,
      description: project.oneLiner,
      url: `/projects/${project.slug}`,
      siteName: "Agrim Sharma",
      locale: "en_AU",
      type: "article",
      // The site's image until each project has its own; a page's openGraph
      // replaces the root's, image and all.
      images: "/opengraph-image",
    },
    twitter: { card: "summary_large_image", title, description: project.oneLiner, images: "/twitter-image" },
  };
}

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!getProject(slug)) notFound();

  return (
    <>
      <a href="#main" className="skip-link">
        Skip to the main content
      </a>
      <Nav />
      <main id="main" className="story-page">
        <StoryOf id={slug} level={1} />
      </main>
      <Footer />
      <AskAgrim />
      <StoryPageLinks />
    </>
  );
}
