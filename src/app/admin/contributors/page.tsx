import AdminNav from "../_components/AdminNav";
import AdminContributorList from "./_components/AdminContributorList";
import { maidenRecords } from "~/lib/megillah-data";
import { loadLiveAuthorAliases, loadLiveCatalog } from "~/lib/megillah-live";
import { contributorsFromCatalog } from "~/lib/megillah-contributors";
import { firestoreQuery } from "~/lib/firestore-rest";

export const dynamic = "force-dynamic";

export default async function AdminContributorsPage() {
  const [catalog, merges] = await Promise.all([loadLiveCatalog(), loadLiveAuthorAliases()]);
  const people = contributorsFromCatalog(catalog, merges);
  const profiles = await firestoreQuery({ collectionId: "contributors", limit: 500 }).catch(() => []);
  const photos = new Map(profiles.map((row) => [row.id, row.data]));
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <AdminNav current="/admin/contributors" />
      <h1 className="font-serif text-4xl">Contributors</h1>
      <p className="mt-2 font-sans text-sm text-muted-foreground">
        Upload a square photo, remove it, merge two bylines, or record a maiden name. The profile keeps her current name. A full maiden name also becomes an alias, so both bylines open this profile. No maiden names are filled in until you add them.
      </p>
      <AdminContributorList
        people={people.map((person) => {
          const profile = photos.get(person.slug);
          return {
            slug: person.slug,
            name: person.name,
            count: person.count,
            photoPath: typeof profile?.photoPath === "string" ? profile.photoPath : "",
            bio: typeof profile?.bio === "string" ? profile.bio : "",
            maidenName:
              maidenRecords([{ slug: person.slug, maidenName: typeof profile?.maidenName === "string" ? profile.maidenName : "" }]).find(
                (row) => row.slug === person.slug,
              )?.maidenName ?? "",
          };
        })}
      />
    </div>
  );
}
