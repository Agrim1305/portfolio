import Image from "next/image";
import { Page } from "@/components/frame/page";
import { ProjectLinks } from "@/components/project-section";
import { shortTitle, THEMES } from "@/components/story";
import { moreProjects } from "@/lib/sections";

const SCENES: Record<string, string> = {
  "portfolio-ai-assistant": "/images/scenes/pages.svg",
  "pacific-village-explorer": "/images/scenes/sea.svg",
  "concurrent-video-player": "/images/scenes/film.svg",
};

export function MoreWork() {
  return (
    <Page id="more" title="More work">
      <ul className="more">
        {moreProjects.map((p, i) => {
          const { cover, accent, ink } = THEMES[p.slug];
          return (
            <li
              key={p.slug}
              className="arrive"
              style={{ "--i": i, "--cover": cover, "--accent-1": accent, "--on-accent": ink } as React.CSSProperties}
            >
              <div className="more-scene">
                <Image src={SCENES[p.slug]} alt="" aria-hidden fill sizes="(min-width: 921px) 33vw, 100vw" />
              </div>
              <h3>{shortTitle(p)}</h3>
              <p>{p.screen.line}</p>
              <p className="more-number">
                <b>{p.screen.number.value}</b> <span>{p.screen.number.label}</span>
              </p>
              {/* Its other links are in the story. */}
              <ProjectLinks project={{ ...p, links: p.links.filter((l) => l.label === "Source") }} />
            </li>
          );
        })}
      </ul>
    </Page>
  );
}
