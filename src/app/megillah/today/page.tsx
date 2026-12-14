import type { Metadata } from "next";
import { loadArchive } from "~/lib/megillah-archive";
import SiteShell from "~/components/SiteShell";
import { MegillahHeading } from "../_components/MegillahNav";
import Throwback from "../_components/Throwback";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Today in Megillah",
  description: "Pieces from this month in earlier years of Megillah.",
};

export default async function TodayPage() {
  const { throwback } = await loadArchive();
  return (
    <SiteShell>
      <MegillahHeading
        title="Today in Megillah"
        lede="Pieces from this month in earlier years of the magazine."
      />
      <Throwback
        items={throwback.items}
        fallback={throwback.fallback}
        socialText={throwback.socialText}
        page
      />
      {throwback.items.length === 0 && (
        <p className="mt-10 text-muted-foreground">Nothing is picked for today yet.</p>
      )}
    </SiteShell>
  );
}
