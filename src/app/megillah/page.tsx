import type { Metadata } from "next";
import Link from "next/link";
import { loadArchive } from "~/lib/megillah-archive";
import SiteShell from "~/components/SiteShell";
import FeaturedIssue from "./_components/FeaturedIssue";
import IssueCard from "./_components/IssueCard";
import { MegillahHeading } from "./_components/MegillahNav";
import SearchBox from "./_components/SearchBox";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Megillah",
  description: "Collection of magazines published by the Mashadi Youth Committee.",
};

const RECENT_COUNT = 5;

export default async function MegillahPage() {
  const { issues, throwback } = await loadArchive();
  const latest = issues[0];
  const recent = issues.slice(1, 1 + RECENT_COUNT);
  const teaser = throwback.items[0];

  return (
    <SiteShell archive>
      <MegillahHeading
        title="Megillah"
        lede="The magazine of our community, in photographs and words."
      />
      <SearchBox className="mt-6" />
      {latest ? (
        <FeaturedIssue issue={latest} />
      ) : (
        <p className="mt-16 text-muted-foreground">No issues yet.</p>
      )}
      {recent.length > 0 && (
        <section aria-label="Recent issues" className="mt-10">
          <h2 className="megillah-rule font-serif text-3xl">Recent issues</h2>
          <ul className="mt-6 space-y-4">
            {recent.map((issue) => (
              <IssueCard key={issue.id} issue={issue} />
            ))}
          </ul>
        </section>
      )}
      <section className="megillah-card mt-10 flex flex-col gap-4 p-6 sm:flex-row sm:items-end sm:justify-between sm:p-8">
        <div>
          <p className="eyebrow text-brand">This Month in Megillah</p>
          <h2 className="mt-2 font-serif text-3xl">
            {throwback.fallback ? "From the archive" : "This month, in earlier years"}
          </h2>
          {teaser && <p className="mt-3 max-w-xl text-muted-foreground">{teaser.title}</p>}
        </div>
        <Link
          href="/megillah/today"
          className="mt-6 inline-flex h-11 shrink-0 items-center rounded-md border border-border bg-background px-5 font-sans text-sm font-medium hover:bg-secondary sm:mt-0"
        >
          Open This Month in Megillah
        </Link>
      </section>
      <div className="mt-10 flex justify-center">
        <Link
          href="/megillah/issues"
          className="inline-flex h-12 items-center rounded-md bg-primary px-8 font-sans text-sm font-medium text-primary-foreground shadow hover:bg-primary/90"
        >
          View all issues
        </Link>
      </div>
    </SiteShell>
  );
}
