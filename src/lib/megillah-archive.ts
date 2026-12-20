import { blurbFor, loadBundledBlurbs, loadSearchArticles } from "~/lib/megillah-data";
import { loadLiveCatalog } from "~/lib/megillah-live";
import { accentFor } from "~/lib/megillah-accent";
import { sectionsForIssue, type IssueSectionGroup } from "~/lib/megillah-sections";
import { selectThrowbacks } from "~/lib/megillah-text";
import { decadesByIssue } from "~/lib/megillah-public";
import { firestoreQuery } from "~/lib/firestore-rest";
import { getLikeCounts, getMegillahs, type ResolvedMegillah } from "~/lib/megillahs";
import { loadViewCounts, viewCountOf } from "~/lib/megillah-views";

export type ArchiveIssue = ResolvedMegillah & {
  blurb: string | null;
  likeCount: number;
  viewCount: number;
  sections: IssueSectionGroup[];
  accent: string;
};

const DECADE_ORDER = ["2020s", "2010s", "2000s", "1990s", "1980s", "Undated"];

export async function loadArchive() {
  const [megillahs, likes, blurbOverrides, views] = await Promise.all([
    getMegillahs(),
    getLikeCounts(),
    firestoreQuery({ collectionId: "megillahBlurbs" }).catch(() => []),
    loadViewCounts().catch(() => ({})),
  ]);
  const overrides = new Map<number, string>();
  for (const row of blurbOverrides) {
    const issue = Number(row.id);
    if (Number.isFinite(issue)) overrides.set(issue, String(row.data.blurb ?? ""));
  }
  const bundled = new Map(loadBundledBlurbs().map((item) => [item.issue, item.blurb]));
  const catalog = await loadLiveCatalog();
  const issues: ArchiveIssue[] = megillahs.map((megillah) => ({
    ...megillah,
    blurb: overrides.has(megillah.issue)
      ? (overrides.get(megillah.issue)?.trim() ? overrides.get(megillah.issue)?.trim() ?? null : null)
      : (blurbFor(megillah.issue) ?? bundled.get(megillah.issue)?.trim() ?? null),
    likeCount: likes.get(megillah.issue) ?? 0,
    viewCount: viewCountOf(views, megillah.issue),
    sections: sectionsForIssue(catalog.filter((article) => article.issue === megillah.issue)),
    accent: accentFor(megillah.issue, megillah.accentColor),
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
  const decades = decadesByIssue(issues.map((megillah) => ({ issue: megillah.issue, date: megillah.releaseDate })));
  for (const megillah of issues) {
    const label = decades.get(megillah.issue) ?? "Undated";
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
