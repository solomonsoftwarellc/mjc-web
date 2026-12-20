import { unstable_cache } from "next/cache";
import type { CatalogArticle, Confidence, TopicDef } from "./megillah-catalog";
import { loadAuthorAliases, loadCatalog, loadTopics } from "./megillah-data";
import { mergeAliasLists, type AuthorMerge } from "./megillah-contributors";
import { firestoreQuery } from "./firestore-rest";
import { applyTitleFixes } from "./megillah-title-fixes";

export type LiveArticle = CatalogArticle & {
  reviewed: boolean;
  editedBy: string;
  editedAt: string;
};

function asConfidence(value: unknown): Confidence {
  return value === "high" || value === "medium" || value === "low" ? value : "low";
}

export function articleFromFields(id: string, data: Record<string, unknown>): LiveArticle {
  const topics = Array.isArray(data.topics)
    ? data.topics.filter((item): item is string => typeof item === "string")
    : String(data.topics ?? "")
        .split(";")
        .map((item) => item.trim())
        .filter(Boolean);
  return {
    article_id: id,
    issue: Number(data.issue),
    date: typeof data.date === "string" ? data.date : null,
    page_start: Number(data.pageStart ?? 0),
    page_end: Number(data.pageEnd ?? 0),
    title: String(data.title ?? ""),
    authors: String(data.authors ?? ""),
    contributor_slugs: String(data.contributorSlugs ?? ""),
    topics: topics.join(";"),
    section: typeof data.section === "string" && data.section ? data.section : "community-updates",
    summary: String(data.summary ?? ""),
    confidence: asConfidence(data.confidence),
    reviewed: data.reviewed === true,
    editedBy: typeof data.editedBy === "string" ? data.editedBy : "",
    editedAt: typeof data.editedAt === "string" ? data.editedAt : "",
  };
}

export function articleToFields(article: LiveArticle): Record<string, unknown> {
  return {
    issue: article.issue,
    date: article.date ?? "",
    pageStart: article.page_start,
    pageEnd: article.page_end,
    title: article.title,
    authors: article.authors,
    contributorSlugs: article.contributor_slugs,
    topics: article.topics.split(";").filter(Boolean),
    section: article.section || "community-updates",
    summary: article.summary,
    confidence: article.confidence,
    reviewed: article.reviewed,
    editedBy: article.editedBy,
    editedAt: article.editedAt,
  };
}

async function readArticles(): Promise<LiveArticle[]> {
  try {
    const [rows, topics] = await Promise.all([
      firestoreQuery({ collectionId: "megillahArticles", limit: 3000 }),
      firestoreQuery({ collectionId: "megillahTopics", limit: 100 }),
    ]);
    const merged = new Map<string, string>();
    for (const topic of topics) {
      if (typeof topic.data.mergedInto === "string") merged.set(topic.id, topic.data.mergedInto);
    }
    if (rows.length > 0) {
      const live = rows.map((row) => {
        const article = articleFromFields(row.id, row.data);
        const topics = [...new Set(article.topics.split(";").filter(Boolean).map((slug) => merged.get(slug) ?? slug))];
        return { ...article, topics: topics.join(";") };
      });
      return applyTitleFixes(live, toLive);
    }
  } catch {
    // The seed file is the backup when Firestore is empty or unreachable.
  }
  return applyTitleFixes(loadCatalog().map(toLive), toLive);
}

function toLive(article: CatalogArticle): LiveArticle {
  return { ...article, reviewed: false, editedBy: "", editedAt: "" };
}

async function readTopics(): Promise<TopicDef[]> {
  try {
    const rows = await firestoreQuery({ collectionId: "megillahTopics", limit: 100 });
    const topics = rows
      .filter((row) => row.data.deleted !== true && !row.data.mergedInto)
      .map((row) => ({
        slug: row.id,
        name: String(row.data.name ?? row.id),
        color: String(row.data.color ?? "#0d224f"),
        description: String(row.data.description ?? ""),
      }));
    if (topics.length > 0) return topics;
  } catch {
    // Fall through to the seed file.
  }
  return loadTopics();
}

export const loadLiveCatalog = unstable_cache(readArticles, ["megillah-articles-v5"], {
  revalidate: 60,
  tags: ["megillah-catalog"],
});

export const loadLiveTopics = unstable_cache(readTopics, ["megillah-topics-v1"], {
  revalidate: 60,
  tags: ["megillah-topics"],
});

async function readAuthorAliases(): Promise<AuthorMerge[]> {
  const extra = await firestoreQuery({ collectionId: "authorAliases", limit: 200 }).catch(() => []);
  return mergeAliasLists(
    loadAuthorAliases(),
    extra.map((row) => ({
      alias: typeof row.data.alias === "string" ? row.data.alias : "",
      canonical: typeof row.data.canonical === "string" ? row.data.canonical : "",
    })),
  );
}

export const loadLiveAuthorAliases = unstable_cache(readAuthorAliases, ["megillah-aliases-v1"], {
  revalidate: 60,
  tags: ["megillah-aliases", "megillah-catalog"],
});

async function readContributorIndex() {
  const [catalog, merges] = await Promise.all([loadLiveCatalog(), loadLiveAuthorAliases()]);
  const { contributorsFromCatalog } = await import("./megillah-contributors");
  return contributorsFromCatalog(catalog, merges);
}

/** Grouped bylines for contributor pages. Cached so each profile does not regroup the catalog. */
export const loadContributorIndex = unstable_cache(readContributorIndex, ["megillah-contributors-v1"], {
  revalidate: 60,
  tags: ["megillah-contributors", "megillah-catalog", "megillah-aliases"],
});
