import type { MetadataRoute } from "next";
import { projects } from "@/lib/projects";
import { VIEMO_PATH } from "@/lib/sections";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: "https://agrimsharma.com",
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 1,
    },
    {
      url: `https://agrimsharma.com${VIEMO_PATH}`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    ...projects.map((p) => ({
      url: `https://agrimsharma.com/projects/${p.slug}`,
      lastModified: new Date(),
      changeFrequency: "monthly" as const,
      priority: p.lead ? 0.8 : 0.6,
    })),
  ];
}
