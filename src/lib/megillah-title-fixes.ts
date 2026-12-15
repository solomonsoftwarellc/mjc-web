import fixes from "../../data/megillah-title-fixes.json";
import type { CatalogArticle } from "./megillah-catalog";

type TitleFix = {
  id: string;
  from: string;
  title: string;
  authors?: string;
  contributor_slugs?: string;
  section?: string;
};
type TitleFixFile = { fix: TitleFix[]; drop: { id: string; from: string }[]; add: CatalogArticle[] };

const data = fixes as TitleFixFile;

/**
 * Corrections to OCR'd article titles, checked against the page images. Each fix and drop only applies while
 * the stored title still equals the old OCR text, so a later edit in the admin portal always wins.
 */
export function applyTitleFixes<T extends CatalogArticle>(articles: T[], extra: (article: CatalogArticle) => T): T[] {
  const fixById = new Map(data.fix.map((item) => [item.id, item]));
  const dropById = new Map(data.drop.map((item) => [item.id, item.from]));
  const out: T[] = [];
  const seen = new Set<string>();
  for (const article of articles) {
    seen.add(article.article_id);
    const dropFrom = dropById.get(article.article_id);
    if (dropFrom !== undefined && dropFrom === article.title) continue;
    const fix = fixById.get(article.article_id);
    if (fix && fix.from === article.title) {
      out.push({
        ...article,
        title: fix.title,
        authors: fix.authors ?? article.authors,
        contributor_slugs: fix.contributor_slugs ?? article.contributor_slugs,
        section: fix.section ?? article.section,
      });
      continue;
    }
    out.push(article);
  }
  for (const added of data.add) {
    if (!seen.has(added.article_id)) out.push(extra(added));
  }
  return out;
}
