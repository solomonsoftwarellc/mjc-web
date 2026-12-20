import { unstable_cache } from "next/cache";
import { firestoreQuery } from "./firestore-rest";
import { viewCountOf, viewLabel } from "./megillah-view-label";

export { viewCountOf, viewLabel };

async function readViewCounts(): Promise<Record<string, number>> {
  const rows = await firestoreQuery({ collectionId: "megillahViews", limit: 300 }).catch(() => []);
  const counts: Record<string, number> = {};
  for (const row of rows) {
    const issue = Number(row.id);
    const count = Number(row.data.count);
    if (Number.isInteger(issue) && issue > 0 && Number.isFinite(count) && count > 0) counts[String(issue)] = Math.floor(count);
  }
  return counts;
}

/** One batched read for Home and All Issues. Short cache so a new view shows up quickly. */
export const loadViewCounts = unstable_cache(readViewCounts, ["megillah-views-v1"], {
  revalidate: 30,
  tags: ["megillah-views"],
});
