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
  description: "The magazine, gathered into the sections that run through every issue.",
};

export default async function SectionsPage() {
  const catalog = await loadLiveCatalog();
  return (
    <SiteShell archive>
      <MegillahHeading title="Sections" lede="Five categories cover the magazine. Finer subjects still live under Topics." />
      <p className="mt-4 font-sans text-sm">
        <Link href="/megillah/topics" className="text-brand hover:underline">Browse finer topics</Link>
      </p>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SECTIONS.map((section) => {
          const rows = catalog.filter((article) => (article.section || "community-updates") === section.slug);
          const sample = rows[0];
          return (
            <li key={section.slug}>
              <Link href={`/megillah/sections/${section.slug}`} className="megillah-card flex h-full flex-col overflow-hidden" style={{ "--issue-accent": section.color } as React.CSSProperties}>
                {sample && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={pageImageUrl(sample.issue, sample.page_start)} alt="" className="h-36 w-full object-contain object-center" />
                )}
                <div className="flex flex-1 flex-col p-4">
                  <p className="font-serif text-2xl" style={{ color: section.color }}>{section.name}</p>
                  <p className="mt-1 font-sans text-sm text-muted-foreground">{section.description}</p>
                  <p className="mt-3 font-sans text-xs uppercase tracking-wide text-muted-foreground">{rows.length} articles</p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </SiteShell>
  );
}
