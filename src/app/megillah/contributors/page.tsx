import type { Metadata } from "next";
import { loadLiveCatalog } from "~/lib/megillah-live";
import { contributorsFromCatalog } from "~/lib/megillah-contributors";
import SiteShell from "~/components/SiteShell";
import { MegillahHeading } from "../_components/MegillahNav";
import ContributorDirectory from "./_components/ContributorDirectory";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Megillah contributors",
  description: "Authors with a byline in Megillah.",
};

export default async function ContributorsPage() {
  const people = contributorsFromCatalog(await loadLiveCatalog()).map((person) => ({
    slug: person.slug,
    name: person.name,
    count: person.count,
    firstYear: person.firstYear,
    lastYear: person.lastYear,
  }));
  return (
    <SiteShell archive>
      <MegillahHeading title="Contributors" lede="People with a byline in the magazine. Spelling variants are combined only when the first name and surname both match." />
      <ContributorDirectory people={people} />
    </SiteShell>
  );
}
