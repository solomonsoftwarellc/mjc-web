import type { Metadata } from "next";
import Link from "next/link";
import { pageImageUrl } from "~/lib/megillah-public";
import { loadLiveCatalog, loadLiveTopics } from "~/lib/megillah-live";
import SiteShell from "~/components/SiteShell";
import { MegillahHeading } from "../_components/MegillahNav";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Megillah topics",
  description: "Articles from Megillah, gathered by subject.",
};

export default async function TopicsPage() {
  const topics = await loadLiveTopics();
  const catalog = await loadLiveCatalog();
  return (
    <SiteShell archive>
      <MegillahHeading title="Topics" lede="Finer subjects inside the magazine. The broader groups are on Sections." />
      <p className="mt-4 font-sans text-sm">
        <Link href="/megillah/sections" className="text-brand hover:underline">Browse the twelve sections</Link>
      </p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {topics.map((topic) => {
          const rows = catalog.filter((article) => article.topics.split(";").includes(topic.slug) && article.confidence !== "low");
          const sample = rows[0];
          return (
            <li key={topic.slug}>
              <Link href={`/megillah/topics/${topic.slug}`} className="megillah-card flex h-full flex-col overflow-hidden">
                {sample && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={pageImageUrl(sample.issue, sample.page_start)} alt="" className="h-36 w-full object-cover object-top" />
                )}
                <div className="flex flex-1 flex-col p-4">
                  <p className="font-serif text-2xl" style={{ color: topic.color }}>{topic.name}</p>
                  <p className="mt-1 font-sans text-sm text-muted-foreground">{topic.description}</p>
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
