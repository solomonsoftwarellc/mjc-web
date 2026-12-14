import Link from "next/link";
import AdminNav from "../_components/AdminNav";
import { loadLiveCatalog } from "~/lib/megillah-live";
import { contributorsFromCatalog } from "~/lib/megillah-contributors";

export const dynamic = "force-dynamic";

export default async function AdminContributorsPage() {
  const people = contributorsFromCatalog(await loadLiveCatalog());
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <AdminNav current="/admin/contributors" />
      <h1 className="font-serif text-4xl">Contributors</h1>
      <p className="mt-2 font-sans text-sm text-muted-foreground">
        Built from bylines on the live article catalog. Change an author on an article and the profile follows.
      </p>
      <ul className="mt-6 divide-y">
        {people.map((person) => (
          <li key={person.slug} className="flex items-center justify-between py-3 font-sans text-sm">
            <Link href={`/megillah/contributors/${person.slug}`} className="font-serif text-xl hover:text-brand">{person.name}</Link>
            <span className="text-muted-foreground">{person.count} articles</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
