import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { maidenRecords } from "~/lib/megillah-data";
import { loadLiveAuthorAliases, loadLiveCatalog, loadLiveTopics } from "~/lib/megillah-live";
import { contributorsFromCatalog, displayNameForSlug, neeLabel, withRecordedNames, yearsActiveLabel } from "~/lib/megillah-contributors";
import { formatIssueDate, pageImageUrl } from "~/lib/megillah-public";
import { firestoreGet } from "~/lib/firestore-rest";
import SiteShell from "~/components/SiteShell";
import MegillahNav from "../../_components/MegillahNav";
import ContributorEditor, { Portrait } from "../../_components/ContributorEditor";

export const revalidate = 60;

type Params = { slug: string };

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const person = contributorsFromCatalog(await loadLiveCatalog(), await loadLiveAuthorAliases()).find((item) => item.slug === params.slug);
  return { title: person?.name ?? "Contributor" };
}

export default async function ContributorPage({ params }: { params: Params }) {
  const [catalog, topics, merges] = await Promise.all([loadLiveCatalog(), loadLiveTopics(), loadLiveAuthorAliases()]);
  const profile = await firestoreGet("contributors", params.slug).catch(() => null);
  const maidenName = maidenRecords([
    { slug: params.slug, maidenName: typeof profile?.data.maidenName === "string" ? profile.data.maidenName : "" },
  ]).find((row) => row.slug === params.slug)?.maidenName ?? "";
  const person = withRecordedNames(contributorsFromCatalog(catalog, merges), merges, [{ slug: params.slug, maidenName }]).find((item) => item.slug === params.slug);
  if (!person) notFound();
  const storedName = typeof profile?.data.displayName === "string" && profile.data.displayName ? profile.data.displayName : person.name;
  const displayName = displayNameForSlug(person.slug, storedName);
  const bio = typeof profile?.data.bio === "string" ? profile.data.bio : "";
  const photoPath = typeof profile?.data.photoPath === "string" ? profile.data.photoPath : "";
  const years = yearsActiveLabel(person.firstYear, person.lastYear);
  const topicBySlug = new Map(topics.map((topic) => [topic.slug, topic]));
  const counts = new Map<string, number>();
  for (const article of person.articles) {
    for (const slug of article.topics) counts.set(slug, (counts.get(slug) ?? 0) + 1);
  }
  const top = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([slug]) => topicBySlug.get(slug))
    .filter((topic): topic is NonNullable<typeof topic> => topic != null);

  return (
    <SiteShell archive>
      <header className="pt-2 sm:pt-4">
        <p className="eyebrow text-muted-foreground">Mashadi Youth Committee</p>
        <MegillahNav />
      </header>
      <section className="megillah-card mt-6">
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-8">
          <Portrait name={displayName} photoPath={photoPath} className="h-24 w-24 text-3xl" />
          <div className="min-w-0 flex-1">
            <h1 className="font-serif text-4xl tracking-tight sm:text-5xl">{displayName}</h1>
            {neeLabel(person.maidenName) && (
              <p className="mt-1 font-sans text-sm text-muted-foreground">{neeLabel(person.maidenName)}</p>
            )}
            {person.aliases.length > 0 && (
              <p className="mt-2 font-sans text-sm text-muted-foreground">Also signed {person.aliases.join(", ")}</p>
            )}
            <dl className="mt-4 flex flex-wrap gap-6">
              <div>
                <dt className="eyebrow text-[10px] text-muted-foreground">Articles</dt>
                <dd className="font-serif text-2xl">{person.count}</dd>
              </div>
              <div>
                <dt className="eyebrow text-[10px] text-muted-foreground">Years active</dt>
                <dd className="font-serif text-2xl">{years}</dd>
              </div>
            </dl>
            {top.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-2">
                {top.map((topic) => (
                  <li key={topic.slug}>
                    <Link
                      href={`/megillah/topics/${topic.slug}`}
                      className="rounded-full border px-2 py-1 font-sans text-[11px] uppercase tracking-wide"
                      style={{ color: topic.color, borderColor: topic.color }}
                    >
                      {topic.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {bio && <p className="mt-4 max-w-2xl font-serif text-lg italic text-foreground/90">{bio}</p>}
          </div>
        </div>
      </section>
      <ContributorEditor slug={person.slug} name={displayName} initialBio={bio} initialPhoto={photoPath} />
      <h2 className="megillah-rule mt-10 font-serif text-3xl">Articles</h2>
      <ul className="mt-6 grid gap-4 lg:grid-cols-2">
        {person.articles.map((article) => {
          const articleTopics = article.topics
            .map((slug) => topicBySlug.get(slug))
            .filter((topic): topic is NonNullable<typeof topic> => topic != null);
          return (
            <li key={`${article.issue}-${article.page}-${article.title}`} className="megillah-card">
              <div className="flex gap-4 p-4">
                <Link href={`/megillah/${article.issue}?page=${article.page}`} className="shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={pageImageUrl(article.issue, article.page)}
                    alt=""
                    loading="lazy"
                    className="h-28 w-20 rounded-sm object-cover object-top ring-1 ring-border"
                  />
                </Link>
                <div className="min-w-0">
                  <p className="eyebrow text-muted-foreground">
                    Issue {article.issue} · {formatIssueDate(article.issueDate)}
                  </p>
                  <h3 className="mt-1 font-serif text-xl leading-snug">
                    <Link href={`/megillah/${article.issue}?page=${article.page}`} className="hover:text-brand">
                      {article.title}
                    </Link>
                  </h3>
                  {articleTopics.length > 0 && (
                    <p className="mt-2 flex flex-wrap gap-1">
                      {articleTopics.map((topic) => (
                        <Link
                          key={topic.slug}
                          href={`/megillah/topics/${topic.slug}`}
                          className="rounded-full border px-1.5 py-0.5 font-sans text-[10px] uppercase tracking-wide"
                          style={{ color: topic.color, borderColor: topic.color }}
                        >
                          {topic.name}
                        </Link>
                      ))}
                    </p>
                  )}
                  {article.snippet && <p className="mt-2 font-sans text-sm text-muted-foreground">{article.snippet}</p>}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </SiteShell>
  );
}
