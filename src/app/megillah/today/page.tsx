import type { Metadata } from "next";
import { loadArchive } from "~/lib/megillah-archive";
import { pageImageUrl } from "~/lib/megillah-public";
import SiteShell from "~/components/SiteShell";
import { MegillahHeading } from "../_components/MegillahNav";
import Throwback from "../_components/Throwback";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "This Month in Megillah",
  description: "Pieces from this month in earlier years of Megillah.",
};

export default async function TodayPage() {
  const { issues, throwback } = await loadArchive();
  const covers = new Map(issues.map((issue) => [issue.issue, issue.thumbnailUrl]));
  const items = throwback.items.map((item) => ({
    ...item,
    pageUrl: pageImageUrl(item.issue, item.page),
    coverUrl: covers.get(item.issue) ?? null,
  }));
  return (
    <SiteShell archive>
      <MegillahHeading
        title="This Month in Megillah"
        lede="Pieces from this month in earlier years of the magazine."
      />
      <Throwback
        items={items}
        fallback={throwback.fallback}
        socialText={throwback.socialText}
        page
      />
      {throwback.items.length === 0 && (
        <p className="mt-10 text-muted-foreground">Nothing is picked for this month yet.</p>
      )}
    </SiteShell>
  );
}
