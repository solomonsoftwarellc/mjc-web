import type { MetadataRoute } from "next";
import { listMegillahMeta } from "~/lib/megillahs";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.mashadi.io";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const issues = await listMegillahMeta();
  return [
    {
      url: siteUrl,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${siteUrl}/megillah`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${siteUrl}/megillah/today`,
      changeFrequency: "daily",
      priority: 0.7,
    },
    {
      url: `${siteUrl}/megillah/issues`,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    ...issues
      .filter((issue) => Number.isFinite(issue.issue))
      .map((issue) => ({
        url: `${siteUrl}/megillah/${issue.issue}`,
        lastModified: issue.releaseDate ?? undefined,
        changeFrequency: "yearly" as const,
        priority: 0.6,
      })),
  ];
}
