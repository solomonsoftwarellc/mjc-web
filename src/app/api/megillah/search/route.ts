import { loadTopics } from "~/lib/megillah-data";
import { loadLiveAuthorAliases, loadLiveCatalog } from "~/lib/megillah-live";
import { firestoreQuery } from "~/lib/firestore-rest";
import { searchEntities } from "~/lib/megillah-sections";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q") ?? "";
  const [articles, merges, profiles] = await Promise.all([
    loadLiveCatalog(),
    loadLiveAuthorAliases(),
    firestoreQuery({ collectionId: "contributors", limit: 500 }).catch(() => []),
  ]);
  const result = searchEntities(articles, {
    q: query,
    merges,
    maidens: profiles
      .map((profile) => ({ slug: profile.id, maidenName: typeof profile.data.maidenName === "string" ? profile.data.maidenName : "" }))
      .filter((profile) => profile.maidenName),
    topics: loadTopics().map((topic) => ({ slug: topic.slug, name: topic.name })),
    limit: 12,
  });
  return Response.json(result, {
    headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" },
  });
}
