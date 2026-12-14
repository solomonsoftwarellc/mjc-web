import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatIssueDate, pageImageUrl } from "~/lib/megillah-public";
import { loadLiveCatalog } from "~/lib/megillah-live";
import { sectionBySlug } from "~/lib/megillah-sections";
import SiteShell from "~/components/SiteShell";
import { MegillahHeading } from "../../_components/MegillahNav";

export const revalidate = 60;

type Params = { slug: string };
type Search = { issue?: string };

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: sectionBySlug(params.slug)?.name ?? "Section" };
}

export default async function SectionPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const section = sectionBySlug(params.slug);
  if (!section) notFound();
  const issueFilter = Number(searchParams.issue);
  const articles = (await loadLiveCatalog())
    .filter((article) => (article.section || "community-updates") === section.slug)
    .filter((article) => !Number.isFinite(issueFilter) || issueFilter <= 0 || article.issue === issueFilter)
    .sort((a, b) => b.issue - a.issue || a.page_start - b.page_start);
  return (
    <SiteShell archive>
      <MegillahHeading title={section.name} lede={section.description} />
      <p className="mt-4 font-sans text-sm text-muted-foreground">{articles.length} articles</p>
      <ul className="mt-6 space-y-4">
        {articles.slice(0, 80).map((article) => (
          <li key={article.article_id} className="megillah-card flex gap-4 p-4">
            <Link href={`/megillah/${article.issue}?page=${article.page_start}`} className="shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pageImageUrl(article.issue, article.page_start)} alt="" loading="lazy" className="h-28 w-20 rounded-sm object-cover object-top" />
            </Link>
            <div>
              <p className="eyebrow text-muted-foreground">Issue {article.issue} · {formatIssueDate(article.date)}</p>
              <h2 className="mt-1 font-serif text-2xl">
                <Link href={`/megillah/${article.issue}?page=${article.page_start}`} className="hover:text-brand">{article.title}</Link>
              </h2>
              {article.authors && <p className="mt-1 font-sans text-sm text-muted-foreground">{article.authors}</p>}
            </div>
          </li>
        ))}
      </ul>
    </SiteShell>
  );
}
