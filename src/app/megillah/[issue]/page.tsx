import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { blurbFor, loadBundledBlurbs, loadIssueIndex } from "~/lib/megillah-data";
import { applyArticleEdit, tagText, type ArticleEdit } from "~/lib/megillah-text";
import { formatIssueDate, storageMediaUrl } from "~/lib/megillah-public";
import { firestoreQuery } from "~/lib/firestore-rest";
import { getLikeCounts, getMegillah } from "~/lib/megillahs";
import SiteShell from "~/components/SiteShell";
import IssueExperience from "../_components/IssueExperience";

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
  const [likes, edits, blurbs] = await Promise.all([
    getLikeCounts(),
    firestoreQuery({
      collectionId: "megillahArticleEdits",
      where: { field: "issue", value: issue },
    }).catch(() => []),
    firestoreQuery({ collectionId: "megillahBlurbs" }).catch(() => []),
  ]);
  const overrides = new Map<number, string>();
  for (const row of blurbs) {
    if (Number(row.id) === issue) overrides.set(issue, String(row.data.blurb ?? ""));
  }
  const bundled = new Map(loadBundledBlurbs().map((item) => [item.issue, item.blurb]));
  const override = overrides.get(issue)?.trim() ?? "";
  const blurb = overrides.has(issue)
    ? override ? override : null
    : blurbFor(issue, undefined) ?? bundled.get(issue) ?? null;

  const editById = new Map(edits.map((edit) => [edit.id, edit.data]));
  const articles = (index?.articles ?? []).map((article) => {
    const raw = editById.get(article.id);
    const edit: ArticleEdit | null = raw
      ? {
          title: typeof raw.title === "string" ? raw.title : undefined,
          authors: stringList(raw.authors),
          tags: stringList(raw.tags),
          people: stringList(raw.people),
        }
      : null;
    const merged = applyArticleEdit(article, edit);
    return {
      id: merged.id,
      title: merged.title,
      authors: merged.authors,
      pageStart: merged.pageStart,
      pageEnd: merged.pageEnd,
      tags: tagText(merged.title, merged.text),
      mentions: merged.mentions,
    };
  });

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
        imagesReady={Boolean(index?.images)}
        pageCount={index?.pageCount ?? 0}
        initialPage={initialPage}
        articles={articles}
      />
    </SiteShell>
  );
}

function stringList(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : undefined;
}
