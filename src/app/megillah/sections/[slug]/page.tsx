import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { decadeLabel, decadesByIssue, formatIssueDate, pageImageUrl } from "~/lib/megillah-public";
import { listMegillahMeta } from "~/lib/megillahs";
import { loadLiveCatalog } from "~/lib/megillah-live";
import { articleAuthors, PHOTO_GROUPS, photoGroupOf, photoYearOf, sectionBySlug, type PhotoGroupSlug } from "~/lib/megillah-sections";
import SiteShell from "~/components/SiteShell";
import { MegillahHeading } from "../../_components/MegillahNav";

export const revalidate = 60;

const PAGE_SIZE = 40;

type Params = { slug: string };
type Search = { decade?: string; issue?: string; sort?: string; page?: string; group?: string };

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: sectionBySlug(params.slug)?.name ?? "Section" };
}

export default async function SectionPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const section = sectionBySlug(params.slug);
  if (!section) notFound();
  const catalog = (await loadLiveCatalog()).filter((article) => (article.section || "community-updates") === section.slug);
  const issueDecades = decadesByIssue(
    (await listMegillahMeta().catch(() => [])).map((row) => ({ issue: row.issue, date: row.releaseDate })),
  );
  const decadeOf = (article: { issue: number; date?: string | null }) => {
    const own = decadeLabel(article.date);
    return own !== "Undated" ? own : (issueDecades.get(article.issue) ?? own);
  };
  const decades = [...new Set(catalog.map((article) => decadeOf(article)))].sort();
  const decade = decades.includes(searchParams.decade ?? "") ? searchParams.decade ?? "all" : "all";
  const sort = searchParams.sort === "oldest" ? "oldest" : "newest";
  const inDecade = catalog.filter((article) => decade === "all" || decadeOf(article) === decade);
  const issues = [...new Set(inDecade.map((article) => article.issue))].sort((a, b) => b - a);
  const issueNumber = Number(searchParams.issue);
  const issue = issues.includes(issueNumber) ? issueNumber : 0;
  const rows = inDecade
    .filter((article) => issue === 0 || article.issue === issue)
    .sort((a, b) => {
      const dir = sort === "oldest" ? 1 : -1;
      return dir * (a.issue - b.issue) || a.page_start - b.page_start;
    });
  const group = PHOTO_GROUPS.some((item) => item.slug === searchParams.group) ? (searchParams.group as PhotoGroupSlug) : "all";
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const requested = Number(searchParams.page);
  const page = Number.isFinite(requested) && requested >= 1 ? Math.min(pageCount, Math.floor(requested)) : 1;
  const visible = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const query = (next: { decade?: string; issue?: string; sort?: string; page?: number }) => {
    const search = new URLSearchParams();
    const chosenDecade = next.decade ?? decade;
    const chosenIssue = next.issue ?? (issue ? String(issue) : "");
    const chosenSort = next.sort ?? sort;
    if (chosenDecade && chosenDecade !== "all") search.set("decade", chosenDecade);
    if (chosenIssue && chosenIssue !== "0") search.set("issue", chosenIssue);
    if (chosenSort === "oldest") search.set("sort", "oldest");
    if (section.slug === "photos" && group !== "all") search.set("group", group);
    if (next.page && next.page > 1) search.set("page", String(next.page));
    const text = search.toString();
    return text ? `?${text}` : "";
  };

  return (
    <SiteShell archive>
      <p className="font-sans text-sm">
        <Link href="/megillah/sections" className="hover:text-brand" style={{ color: section.color }}>All sections</Link>
      </p>
      <MegillahHeading title={section.name} lede={section.description} />
      <form method="get" className="mt-6 flex flex-wrap items-end gap-3">
        <label className="font-sans text-sm">
          <span className="mb-1 block text-xs uppercase tracking-wide text-muted-foreground">Decade</span>
          <select name="decade" defaultValue={decade} className="rounded-md border border-[#e4dccb] bg-white px-3 py-2">
            <option value="all">All decades</option>
            {decades.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="font-sans text-sm">
          <span className="mb-1 block text-xs uppercase tracking-wide text-muted-foreground">Issue</span>
          <select name="issue" defaultValue={issue ? String(issue) : "all"} className="rounded-md border border-[#e4dccb] bg-white px-3 py-2">
            <option value="all">All issues</option>
            {issues.map((item) => <option key={item} value={item}>Issue {item}</option>)}
          </select>
        </label>
        <label className="font-sans text-sm">
          <span className="mb-1 block text-xs uppercase tracking-wide text-muted-foreground">Sort</span>
          <select name="sort" defaultValue={sort} className="rounded-md border border-[#e4dccb] bg-white px-3 py-2">
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
          </select>
        </label>
        {section.slug === "photos" && group !== "all" && <input type="hidden" name="group" value={group} />}
        <button type="submit" className="rounded-md px-4 py-2 font-sans text-sm text-white" style={{ background: section.color }}>
          Apply
        </button>
      </form>
      <p className="mt-4 font-sans text-sm text-muted-foreground">{rows.length} articles</p>
      {section.slug === "photos" && (
        <PhotoGroups rows={rows} color={section.color} active={group} decade={decade} issue={issue} sort={sort} />
      )}
      {section.slug !== "photos" && (
      <ul className="mt-4 divide-y divide-[#e7e0d2] border-y border-[#e7e0d2]">
        {visible.map((article) => {
          const authors = articleAuthors(article.authors, article.contributor_slugs) ?? [];
          return (
            <li key={article.article_id} className="flex gap-4 py-4">
              <Link href={`/megillah/${article.issue}?page=${article.page_start}`} className="shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={pageImageUrl(article.issue, article.page_start)}
                  alt=""
                  loading="lazy"
                  className="h-28 w-20 bg-[#f6f1e6] object-contain"
                />
              </Link>
              <div className="min-w-0">
                <p className="font-sans text-xs uppercase tracking-wide text-muted-foreground">
                  Issue {article.issue} · {formatIssueDate(article.date)}
                </p>
                <h2 className="mt-1 font-serif text-2xl leading-snug">
                  <Link href={`/megillah/${article.issue}?page=${article.page_start}`} className="hover:text-brand">
                    {article.title}
                  </Link>
                </h2>
                {authors.length > 0 && (
                  <p className="mt-1 font-sans text-sm">
                    {authors.map((author, index) => (
                      <span key={`${author.name}-${index}`}>
                        {index > 0 && " & "}
                        {author.slug ? (
                          <Link href={`/megillah/contributors/${author.slug}`} className="hover:underline" style={{ color: section.color }}>
                            {author.name}
                          </Link>
                        ) : (
                          <span className="text-muted-foreground">{author.name}</span>
                        )}
                      </span>
                    ))}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      )}
      {section.slug !== "photos" && pageCount > 1 && (
        <p className="mt-4 flex gap-4 font-sans text-sm">
          {page > 1 && <Link href={query({ page: page - 1 })} className="hover:text-brand">Previous</Link>}
          <span className="text-muted-foreground">Page {page} of {pageCount}</span>
          {page < pageCount && <Link href={query({ page: page + 1 })} className="hover:text-brand">Next</Link>}
        </p>
      )}
    </SiteShell>
  );
}

type PhotoRow = {
  article_id: string;
  issue: number;
  date: string | null;
  page_start: number;
  title: string;
  authors: string;
  contributor_slugs: string;
};

function PhotoGroups({
  rows,
  color,
  active,
  decade,
  issue,
  sort,
}: {
  rows: PhotoRow[];
  color: string;
  active: PhotoGroupSlug | "all";
  decade: string;
  issue: number;
  sort: string;
}) {
  const labeled = rows.map((row) => ({
    row,
    group: photoGroupOf(row.title, row.issue, row.page_start),
    year: photoYearOf(row.title, row.date, row.issue, row.page_start),
  }));
  const href = (slug: string) => {
    const search = new URLSearchParams();
    if (decade !== "all") search.set("decade", decade);
    if (issue) search.set("issue", String(issue));
    if (sort === "oldest") search.set("sort", "oldest");
    if (slug !== "all") search.set("group", slug);
    const text = search.toString();
    return text ? `?${text}` : "?";
  };
  const shown = active === "all" ? PHOTO_GROUPS : PHOTO_GROUPS.filter((group) => group.slug === active);
  return (
    <div>
      <nav aria-label="Photo events" className="mt-4 flex flex-wrap gap-2">
        <Link href={href("all")} className={`rounded-full border px-3 py-1 font-sans text-xs ${active === "all" ? "text-white" : ""}`} style={active === "all" ? { background: color, borderColor: color } : { color, borderColor: color }}>
          All
        </Link>
        {PHOTO_GROUPS.map((group) => {
          const selected = active === group.slug;
          const count = labeled.filter((item) => item.group === group.slug).length;
          if (count === 0 && group.slug !== active) return null;
          return (
            <Link key={group.slug} href={href(group.slug)} className={`rounded-full border px-3 py-1 font-sans text-xs ${selected ? "text-white" : ""}`} style={selected ? { background: color, borderColor: color } : { color, borderColor: color }}>
              {group.name} {count}
            </Link>
          );
        })}
      </nav>
      {shown.map((group) => {
        const items = labeled.filter((item) => item.group === group.slug);
        if (items.length === 0) return null;
        const years = [...new Set(items.map((item) => item.year))].sort((a, b) => (b ?? 0) - (a ?? 0));
        return (
          <section key={group.slug} className="mt-8">
            <h2 className="font-serif text-3xl" style={{ color }}>{group.name}</h2>
            {years.map((year) => (
              <div key={year ?? "undated"} className="mt-4">
                <h3 className="font-sans text-xs uppercase tracking-wide text-muted-foreground">{year ?? "Year not printed"}</h3>
                <ul className="mt-2 divide-y divide-[#e7e0d2] border-y border-[#e7e0d2]">
                  {items
                    .filter((item) => item.year === year)
                    .sort((a, b) => (sort === "oldest" ? a.row.issue - b.row.issue : b.row.issue - a.row.issue) || a.row.page_start - b.row.page_start)
                    .map(({ row }) => {
                      const authors = articleAuthors(row.authors, row.contributor_slugs) ?? [];
                      return (
                        <li key={row.article_id} className="flex gap-4 py-4">
                          <Link href={`/megillah/${row.issue}?page=${row.page_start}`} className="shrink-0">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={pageImageUrl(row.issue, row.page_start)} alt="" loading="lazy" className="h-28 w-20 bg-[#f6f1e6] object-contain" />
                          </Link>
                          <div className="min-w-0">
                            <p className="font-sans text-xs uppercase tracking-wide text-muted-foreground">Issue {row.issue} · {formatIssueDate(row.date)}</p>
                            <h3 className="mt-1 font-serif text-2xl leading-snug">
                              <Link href={`/megillah/${row.issue}?page=${row.page_start}`} className="hover:text-brand">{row.title}</Link>
                            </h3>
                            {authors.length > 0 && (
                              <p className="mt-1 font-sans text-sm">
                                {authors.map((author, index) => (
                                  <span key={`${author.name}-${index}`}>
                                    {index > 0 && " & "}
                                    {author.slug ? (
                                      <Link href={`/megillah/contributors/${author.slug}`} className="hover:underline" style={{ color }}>{author.name}</Link>
                                    ) : (
                                      <span className="text-muted-foreground">{author.name}</span>
                                    )}
                                  </span>
                                ))}
                              </p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                </ul>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}
