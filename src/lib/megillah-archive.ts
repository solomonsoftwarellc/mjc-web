import { blurbFor, loadBundledBlurbs, loadHighlights, loadSearchArticles } from "~/lib/megillah-data";
import { loadLiveCatalog } from "~/lib/megillah-live";
import { fold } from "~/lib/megillah-text";
import type { Highlight } from "~/lib/megillah-toc";
import { selectThrowbacks } from "~/lib/megillah-text";
import { decadeLabel } from "~/lib/megillah-public";
import { firestoreQuery } from "~/lib/firestore-rest";
import { getLikeCounts, getMegillahs, type ResolvedMegillah } from "~/lib/megillahs";

export type ArchiveIssue = ResolvedMegillah & {
  blurb: string | null;
  likeCount: number;
  highlights: Highlight[];
};

const DECADE_ORDER = ["2020s", "2010s", "2000s", "1990s", "1980s", "Undated"];

export async function loadArchive() {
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
  const catalog = await loadLiveCatalog();
  const highlights = loadHighlights();
  const issues: ArchiveIssue[] = megillahs.map((megillah) => ({
    ...megillah,
    blurb: overrides.has(megillah.issue)
      ? (overrides.get(megillah.issue)?.trim() ? overrides.get(megillah.issue)?.trim() ?? null : null)
      : (blurbFor(megillah.issue) ?? bundled.get(megillah.issue)?.trim() ?? null),
    likeCount: likes.get(megillah.issue) ?? 0,
    highlights: (highlights.get(megillah.issue) ?? []).map((entry) => {
      const row =
        catalog.find((item) => item.issue === megillah.issue && item.page_start === entry.page && fold(item.title) === fold(entry.title)) ??
        catalog.find((item) => item.issue === megillah.issue && item.page_start === entry.page);
      return { ...entry, topics: row ? row.topics.split(";").filter(Boolean).slice(0, 3) : [] };
    }),
  }));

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

  return { issues, throwback };
}

export function groupByDecade(issues: ArchiveIssue[]) {
  const groups = new Map<string, ArchiveIssue[]>();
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
  return { groups, labels };
}
