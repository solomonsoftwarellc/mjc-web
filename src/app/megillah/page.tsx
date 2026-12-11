import type { Metadata } from "next";
import Link from "next/link";
import { blurbFor, loadSearchArticles, loadBundledBlurbs } from "~/lib/megillah-data";
import { selectThrowbacks } from "~/lib/megillah-text";
import { decadeLabel, decadeSlug } from "~/lib/megillah-public";
import { firestoreQuery } from "~/lib/firestore-rest";
import { getLikeCounts, getMegillahs } from "~/lib/megillahs";
import SiteShell, { PageTitle } from "~/components/SiteShell";
import MegillahItem from "./_components/MegillahItem/MegillahItem";
import SearchBox from "./_components/SearchBox";
import SubscribeForm from "./_components/SubscribeForm";
import DecadeBar from "./_components/DecadeBar";
import Throwback from "./_components/Throwback";
import LikeButton from "./_components/LikeButton";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Megillah",
  description: "Collection of magazines published by the Mashadi Youth Committee.",
};

const DECADE_ORDER = ["2020s", "2010s", "2000s", "1990s", "1980s", "Undated"];

export default async function MegillahPage() {
  const [megillahs, likes, blurbOverrides] = await Promise.all([
    getMegillahs(),
    getLikeCounts(),
    firestoreQuery({ collectionId: "megillahBlurbs" }).catch(() => []),
  ]);
  const overrides = new Map<number, string>();
  for (const row of blurbOverrides) {
    const issue = Number(row.id);
    if (Number.isFinite(issue)) overrides.set(issue, String(row.data.blurb ?? ""));
  }
  const bundled = new Map(loadBundledBlurbs().map((item) => [item.issue, item.blurb]));
  const issues = megillahs.map((megillah) => ({
    ...megillah,
    blurb: overrides.has(megillah.issue)
      ? (overrides.get(megillah.issue)?.trim() ? overrides.get(megillah.issue)?.trim() ?? null : null)
      : (blurbFor(megillah.issue) ?? bundled.get(megillah.issue)?.trim() ?? null),
    likeCount: likes.get(megillah.issue) ?? 0,
  }));

  const latest = issues[0];
  const groups = new Map<string, typeof issues>();
  for (const megillah of issues) {
    const label = decadeLabel(megillah.releaseDate);
    const list = groups.get(label) ?? [];
    list.push(megillah);
    groups.set(label, list);
  }
  const labels = [
    ...DECADE_ORDER.filter((label) => groups.has(label)),
    ...[...groups.keys()].filter((label) => !DECADE_ORDER.includes(label)),
  ];

  const throwback = selectThrowbacks(
    issues.map((megillah) => ({
      issue: megillah.issue,
      releaseDate:
        megillah.releaseDate instanceof Date
          ? megillah.releaseDate.toISOString()
          : megillah.releaseDate,
      blurb: megillah.blurb,
    })),
    loadSearchArticles(),
  );

  return (
    <SiteShell>
      <PageTitle eyebrow="Mashadi Youth Committee" title="Megillah">
        The magazine of our community, in photographs and words. Open a cover to read it here.
      </PageTitle>
      <SearchBox />
      {latest && (
        <section aria-label="Latest issue" className="mx-auto mt-16 max-w-xs">
          <p className="eyebrow mb-5 text-center text-brand">Latest issue</p>
          <Link href={`/megillah/${latest.issue}`} className="group block">
            <MegillahItem
              megillah={latest}
              blurb={latest.blurb}
              blurbVariant="full"
              priority
              sizes="(max-width: 640px) 80vw, 320px"
            />
          </Link>
          <LikeButton issue={latest.issue} initialCount={latest.likeCount} />
        </section>
      )}
      <Throwback items={throwback.items} fallback={throwback.fallback} socialText={throwback.socialText} />
      <SubscribeForm />
      {labels.length > 0 && (
        <div className="mt-16">
          <DecadeBar labels={labels} />
          {labels.map((label) => (
            <section
              key={label}
              id={`decade-${decadeSlug(label)}`}
              aria-label={label}
              className="scroll-mt-20 pt-12"
            >
              <h2 className="font-serif text-4xl">{label}</h2>
              <div className="mt-8 grid grid-cols-2 gap-x-6 gap-y-12 sm:grid-cols-3 md:grid-cols-4">
                {(groups.get(label) ?? []).map((megillah, index) => (
                  <div key={megillah.id}>
                    <Link href={`/megillah/${megillah.issue}`} className="group block">
                      <MegillahItem
                        megillah={megillah}
                        blurb={megillah.blurb}
                        priority={index < 4}
                      />
                    </Link>
                    <LikeButton issue={megillah.issue} initialCount={megillah.likeCount} />
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
      {!latest && (
        <p className="mt-16 text-center text-muted-foreground">No issues yet.</p>
      )}
    </SiteShell>
  );
}
