import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { loadLiveCatalog } from "~/lib/megillah-live";
import { contributorsFromCatalog } from "~/lib/megillah-contributors";
import { formatIssueDate } from "~/lib/megillah-public";
import { firestoreGet } from "~/lib/firestore-rest";
import SiteShell from "~/components/SiteShell";
import { MegillahHeading } from "../../_components/MegillahNav";
import ContributorEditor, { Portrait } from "../../_components/ContributorEditor";

export const revalidate = 60;

type Params = { slug: string };

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const person = contributorsFromCatalog(await loadLiveCatalog()).find((item) => item.slug === params.slug);
  return { title: person?.name ?? "Contributor" };
}

export default async function ContributorPage({ params }: { params: Params }) {
  const person = contributorsFromCatalog(await loadLiveCatalog()).find((item) => item.slug === params.slug);
  if (!person) notFound();
  const profile = await firestoreGet("contributors", params.slug).catch(() => null);
  const displayName = typeof profile?.data.displayName === "string" && profile.data.displayName ? profile.data.displayName : person.name;
  const bio = typeof profile?.data.bio === "string" ? profile.data.bio : "";
  const photoPath = typeof profile?.data.photoPath === "string" ? profile.data.photoPath : "";
  const years = person.firstYear && person.lastYear ? `${person.firstYear}–${person.lastYear}` : "Years not recorded";
  return (
    <SiteShell archive>
      <MegillahHeading title={displayName} lede={`${person.count} articles · ${years}`} />
      <div className="mt-6 flex items-center gap-4">
        <Portrait name={displayName} photoPath={photoPath} />
        {person.aliases.length > 0 && (
          <p className="font-sans text-sm text-muted-foreground">Also signed {person.aliases.join(", ")}</p>
        )}
      </div>
      {bio && <p className="mt-4 max-w-2xl font-serif text-lg italic text-foreground/90">{bio}</p>}
      <ContributorEditor slug={person.slug} name={displayName} initialBio={bio} initialPhoto={photoPath} />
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
