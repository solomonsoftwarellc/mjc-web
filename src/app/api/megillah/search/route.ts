import { loadTopics } from "~/lib/megillah-data";
import { loadLiveAuthorAliases, loadLiveCatalog } from "~/lib/megillah-live";
import { searchEntities } from "~/lib/megillah-sections";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q") ?? "";
  const [articles, merges] = await Promise.all([loadLiveCatalog(), loadLiveAuthorAliases()]);
  const result = searchEntities(articles, {
    q: query,
    merges,
    topics: loadTopics().map((topic) => ({ slug: topic.slug, name: topic.name })),
    limit: 12,
  });
  return Response.json(result, {
    headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" },
  });
}
