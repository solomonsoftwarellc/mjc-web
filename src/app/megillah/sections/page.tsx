import type { Metadata } from "next";
import Link from "next/link";
import { pageImageUrl } from "~/lib/megillah-public";
import { loadLiveCatalog } from "~/lib/megillah-live";
import { SECTIONS } from "~/lib/megillah-sections";
import SiteShell from "~/components/SiteShell";
import { MegillahHeading } from "../_components/MegillahNav";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Megillah sections",
  description: "Five categories cover the magazine: features, community news, Israel, photos, and humor.",
};

export default async function SectionsPage() {
  const catalog = await loadLiveCatalog();
  return (
    <SiteShell archive>
      <MegillahHeading
        title="Sections"
        lede="Five categories cover the magazine. Open one to filter by decade or issue, and to read each article from its page."
      />
      <ul className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {SECTIONS.map((section) => {
          const rows = catalog
            .filter((article) => (article.section || "community-updates") === section.slug)
            .sort((a, b) => b.issue - a.issue || a.page_start - b.page_start);
          const recent = rows.slice(0, 3);
          return (
            <li key={section.slug}>
              <Link
                href={`/megillah/sections/${section.slug}`}
                className="flex h-full flex-col overflow-hidden rounded-md border border-[#e4dccb] shadow-sm transition hover:-translate-y-0.5"
                style={{
                  borderTop: `4px solid ${section.color}`,
                  background: `color-mix(in srgb, ${section.color} 7%, #fffdf8)`,
                }}
              >
                <div className="flex gap-2 px-4 pt-4">
                  {recent.map((article) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={article.article_id}
                      src={pageImageUrl(article.issue, article.page_start)}
                      alt=""
                      className="h-24 w-16 bg-[#f6f1e6] object-contain"
                    />
                  ))}
                </div>
                <div className="flex flex-1 flex-col px-4 pb-4 pt-3">
                  <p className="font-serif text-3xl leading-tight" style={{ color: section.color }}>{section.name}</p>
                  <p className="mt-2 font-sans text-sm leading-relaxed text-muted-foreground">{section.description}</p>
                  <p className="mt-3 font-sans text-xs uppercase tracking-wide" style={{ color: section.color }}>
                    {rows.length} articles
                  </p>
                  {recent.length > 0 && (
                    <ul className="mt-3 space-y-1 border-t border-[#e7e0d2] pt-3">
                      {recent.map((article) => (
                        <li key={`${article.article_id}-title`} className="truncate font-serif text-base text-foreground/90">
                          {article.title}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </SiteShell>
  );
}
