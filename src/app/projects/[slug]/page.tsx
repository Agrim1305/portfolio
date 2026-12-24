import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Nav } from "@/components/nav";
import { Footer } from "@/components/footer";
import { AskAgrim } from "@/components/ask-agrim";
import { CaseStudy, CaseStudyHero } from "@/components/case-study";
import { adjacentProjects, getProject, projects } from "@/lib/projects";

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
  const project = getProject(slug);
  if (!project) notFound();
  const { prev, next } = adjacentProjects(project.slug);

  return (
    <>
      <Nav />
      <main className="wrap pb-24 pt-[88px] lg:pb-32 lg:pt-[104px]">
        <Link
          href="/#work"
          className="inline-flex min-h-11 items-center gap-2 text-sm text-ink-muted transition-colors hover:text-ink"
        >
          <ArrowLeft className="size-4" aria-hidden />
          All projects
        </Link>

        {/* Laid out like the panel a home page card opens into. */}
        <article className="mx-auto mt-8 max-w-[1100px] lg:mt-12">
          <div className="overflow-hidden rounded-[28px] border border-white/12">
            <CaseStudyHero project={project} />
          </div>
          <div className="px-1 pt-6 lg:px-[90px] lg:pt-8">
            <CaseStudy project={project} />
          </div>
        </article>

        <nav
          aria-label="More projects"
          className="mx-auto mt-20 grid max-w-[1020px] gap-4 border-t border-hairline pt-10 sm:grid-cols-2"
        >
          {prev ? (
            <Link
              href={`/projects/${prev.slug}`}
              className="lift rounded-3xl border border-hairline bg-surface p-6 transition-colors hover:border-accent/60"
            >
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.15em] text-ink-muted">
                <ArrowLeft className="size-3.5" aria-hidden />
                Previous
              </span>
              <span className="mt-2 block font-display text-xl font-bold text-ink">
                {prev.title}
              </span>
            </Link>
          ) : (
            <span className="hidden sm:block" />
          )}
          {next && (
            <Link
              href={`/projects/${next.slug}`}
              className="lift rounded-3xl border border-hairline bg-surface p-6 text-right transition-colors hover:border-accent/60"
            >
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.15em] text-ink-muted">
                Next
                <ArrowRight className="size-3.5" aria-hidden />
              </span>
              <span className="mt-2 block font-display text-xl font-bold text-ink">
                {next.title}
              </span>
            </Link>
          )}
        </nav>
      </main>
      <Footer />
      <AskAgrim />
    </>
  );
}
