import type { Metadata } from "next";
import { maidenRecords } from "~/lib/megillah-data";
import { loadLiveAuthorAliases, loadLiveCatalog, loadLiveTopics } from "~/lib/megillah-live";
import { contributorsFromCatalog, withRecordedNames } from "~/lib/megillah-contributors";
import { firestoreQuery } from "~/lib/firestore-rest";
import SiteShell from "~/components/SiteShell";
import { MegillahHeading } from "../_components/MegillahNav";
import ContributorDirectory from "./_components/ContributorDirectory";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Megillah contributors",
  description: "Authors with a byline in Megillah.",
};

export default async function ContributorsPage() {
  const [catalog, topics, profiles, merges] = await Promise.all([
    loadLiveCatalog(),
    loadLiveTopics(),
    firestoreQuery({ collectionId: "contributors", limit: 500 }).catch(() => []),
    loadLiveAuthorAliases(),
  ]);
  const topicBySlug = new Map(topics.map((topic) => [topic.slug, topic]));
  const photoBySlug = new Map(
    profiles.map((profile) => [profile.id, typeof profile.data.photoPath === "string" ? profile.data.photoPath : ""]),
  );
  const maidens = maidenRecords(
    profiles.map((profile) => ({ slug: profile.id, maidenName: typeof profile.data.maidenName === "string" ? profile.data.maidenName : "" })),
  );
  const people = withRecordedNames(contributorsFromCatalog(catalog, merges), merges, maidens).map((person) => {
    const counts = new Map<string, number>();
    for (const article of person.articles) {
      for (const slug of article.topics) counts.set(slug, (counts.get(slug) ?? 0) + 1);
    }
    const top = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([slug]) => topicBySlug.get(slug))
      .filter((topic): topic is NonNullable<typeof topic> => topic != null);
    return {
      slug: person.slug,
      name: person.name,
      maidenName: person.maidenName,
      count: person.count,
      firstYear: person.firstYear,
      lastYear: person.lastYear,
      photoPath: photoBySlug.get(person.slug) ?? "",
      topics: top.map((topic) => ({ slug: topic.slug, name: topic.name, color: topic.color })),
    };
  });
  return (
    <SiteShell archive>
      <MegillahHeading title="Contributors" lede="People with a byline in the magazine. The same person is combined when both names match, or when an editor has merged the spellings." />
      <ContributorDirectory people={people} />
    </SiteShell>
  );
}
