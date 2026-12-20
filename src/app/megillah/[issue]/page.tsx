import { isSpreadScan } from "~/lib/megillah-spread-scans";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { blurbFor, loadBundledBlurbs, loadIssueIndex } from "~/lib/megillah-data";
import { loadLiveCatalog } from "~/lib/megillah-live";
import { formatIssueDate, storageMediaUrl } from "~/lib/megillah-public";
import { firestoreGet, firestoreQuery } from "~/lib/firestore-rest";
import { getLikeCounts, getMegillah, listMegillahMeta } from "~/lib/megillahs";
import SiteShell from "~/components/SiteShell";
import IssueExperience from "../_components/IssueExperience";
import { sectionsForIssue } from "~/lib/megillah-sections";
import { accentFor, issueCardStyle } from "~/lib/megillah-accent";

export const dynamic = "force-dynamic";

type Params = { issue: string };
type Search = { page?: string };

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const issue = Number(params.issue);
  if (!Number.isInteger(issue) || issue <= 0) return { title: "Megillah" };
  const megillah = await getMegillah(issue);
  const dateLabel = formatIssueDate(megillah?.releaseDate ?? null);
  const blurb = blurbFor(issue);
  const description = blurb
    ? `Issue ${issue}${dateLabel === "No date recorded" ? "" : `, ${dateLabel}`}. ${blurb}`
    : `Read issue ${issue} of Megillah, the magazine of the Mashadi Youth Committee.`;
  const cover = megillah?.thumbnailPathOnFirebaseStorage
    ? storageMediaUrl(megillah.thumbnailPathOnFirebaseStorage)
    : undefined;
  return {
    title: `Issue ${issue}`,
    description,
    openGraph: {
      title: `Megillah issue ${issue}`,
      description,
      type: "article",
      images: cover ? [{ url: cover, alt: `Cover of Megillah issue ${issue}` }] : undefined,
    },
    twitter: {
      card: cover ? "summary_large_image" : "summary",
      title: `Megillah issue ${issue}`,
      description,
      images: cover ? [cover] : undefined,
    },
  };
}

export default async function IssuePage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Search;
}) {
  const issue = Number(params.issue);
  if (!Number.isInteger(issue) || issue <= 0) notFound();
  const megillah = await getMegillah(issue);
  if (!megillah) notFound();

  const index = loadIssueIndex(issue);
  const requested = Number(searchParams.page);
  const initialPage =
    Number.isInteger(requested) && requested > 0 ? requested : 1;
  const [likes, blurbs, catalog, views] = await Promise.all([
    getLikeCounts(),
    firestoreQuery({ collectionId: "megillahBlurbs" }).catch(() => []),
    loadLiveCatalog(),
    firestoreGet("megillahViews", String(issue), undefined, "no-store").catch(() => null),
  ]);
  const viewCount = Number(views?.data.count);
  const shownViews = Number.isFinite(viewCount) && viewCount > 0 ? Math.floor(viewCount) : 0;
  const overrides = new Map<number, string>();
  for (const row of blurbs) {
    if (Number(row.id) === issue) overrides.set(issue, String(row.data.blurb ?? ""));
  }
  const bundled = new Map(loadBundledBlurbs().map((item) => [item.issue, item.blurb]));
  const override = overrides.get(issue)?.trim() ?? "";
  const blurb = overrides.has(issue)
    ? override ? override : null
    : blurbFor(issue, undefined) ?? bundled.get(issue) ?? null;

  const listed = await listMegillahMeta().catch(() => []);
  const numbers = [
    ...new Set(
      (listed.length > 0 ? listed.map((row) => row.issue) : catalog.map((article) => article.issue)).filter(
        (value) => Number.isInteger(value) && value > 0,
      ),
    ),
  ].sort((a, b) => a - b);
  const olderIssue = [...numbers].reverse().find((value) => value < issue) ?? null;
  const newerIssue = numbers.find((value) => value > issue) ?? null;

  const articles = catalog
    .filter((article) => article.issue === issue)
    .sort((a, b) => a.page_start - b.page_start)
    .map((article) => ({
      id: article.article_id,
      title: article.title,
      authors: article.authors ? article.authors.split(/\s*(?:;|&)\s*/).map((name) => name.trim()).filter(Boolean) : [],
      pageStart: article.page_start,
      pageEnd: article.page_end,
      tags: [] as string[],
      mentions: [],
    }));

  const release =
    megillah.releaseDate instanceof Date
      ? megillah.releaseDate
      : megillah.releaseDate
        ? new Date(megillah.releaseDate)
        : null;

  return (
    <SiteShell archive>
      <IssueExperience
        issue={megillah.issue}
        dateLabel={formatIssueDate(release)}
        thumbnailUrl={megillah.thumbnailUrl}
        pdfUrl={megillah.pdfUrl}
        blurb={blurb}
        likeCount={likes.get(megillah.issue) ?? 0}
        viewCount={shownViews}
        imagesReady={Boolean(index?.images)}
        pageCount={index?.pageCount ?? 0}
        initialPage={initialPage}
        spreadScan={isSpreadScan(megillah.issue)}
        articles={articles}
        sections={sectionsForIssue(catalog.filter((article) => article.issue === issue))}
        cardStyle={issueCardStyle(accentFor(megillah.issue, megillah.accentColor)) as React.CSSProperties}
        coverDate={release ? release.toISOString() : null}
        newerIssue={newerIssue}
        olderIssue={olderIssue}
      />
    </SiteShell>
  );
}
