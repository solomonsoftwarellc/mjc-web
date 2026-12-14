import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { loadLiveCatalog } from "~/lib/megillah-live";
import { contributorsFromCatalog } from "~/lib/megillah-contributors";
import { formatIssueDate } from "~/lib/megillah-public";
import SiteShell from "~/components/SiteShell";
import { MegillahHeading } from "../../_components/MegillahNav";
import Initials from "../../_components/Initials";

export const revalidate = 60;

type Params = { slug: string };

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const person = contributorsFromCatalog(await loadLiveCatalog()).find((item) => item.slug === params.slug);
  return { title: person?.name ?? "Contributor" };
}

export default async function ContributorPage({ params }: { params: Params }) {
  const person = contributorsFromCatalog(await loadLiveCatalog()).find((item) => item.slug === params.slug);
  if (!person) notFound();
  const years = person.firstYear && person.lastYear ? `${person.firstYear}–${person.lastYear}` : "Years not recorded";
  return (
    <SiteShell archive>
      <MegillahHeading title={person.name} lede={`${person.count} articles · ${years}`} />
      <div className="mt-6 flex items-center gap-4">
        <Initials name={person.name} className="h-16 w-16 text-xl" />
        {person.aliases.length > 0 && (
          <p className="font-sans text-sm text-muted-foreground">Also signed {person.aliases.join(", ")}</p>
        )}
      </div>
      <ul className="mt-8 space-y-4">
        {person.articles.map((article) => (
          <li key={`${article.issue}-${article.page}-${article.title}`} className="megillah-card p-4">
            <p className="eyebrow text-muted-foreground">Issue {article.issue} · {formatIssueDate(article.issueDate)}</p>
            <h2 className="mt-1 font-serif text-2xl">
              <Link href={`/megillah/${article.issue}?page=${article.page}`} className="hover:text-brand">{article.title}</Link>
            </h2>
            {article.snippet && <p className="mt-2 font-sans text-sm text-muted-foreground">{article.snippet}</p>}
          </li>
        ))}
      </ul>
    </SiteShell>
  );
}
