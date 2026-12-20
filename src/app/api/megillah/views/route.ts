import { revalidatePath, revalidateTag } from "next/cache";
import { firestoreGet, firestoreIncrement } from "~/lib/firestore-rest";

export const dynamic = "force-dynamic";

const BOT = /bot|crawler|spider|crawling|googlebot|bingbot|yandex|duckduckgo|slurp|baiduspider|headlesschrome/i;

function issueNumber(value: unknown) {
  const issue = Number(value);
  return Number.isInteger(issue) && issue > 0 && issue < 1000 ? issue : null;
}

/** Count one real page view. Bots, crawlers, and empty user agents are ignored. */
export async function POST(request: Request) {
  const agent = request.headers.get("user-agent") ?? "";
  if (!agent || BOT.test(agent)) {
    return Response.json({ counted: false, count: null });
  }
  const body = (await request.json().catch(() => null)) as { issue?: unknown } | null;
  const issue = issueNumber(body?.issue);
  if (!issue) return Response.json({ error: "Missing issue." }, { status: 400 });
  try {
    const megillah = await firestoreGet("megillahs", String(issue), undefined, "no-store");
    if (!megillah) return Response.json({ error: "Unknown issue." }, { status: 404 });
    await firestoreIncrement("megillahViews", String(issue), "count");
    const saved = await firestoreGet("megillahViews", String(issue), undefined, "no-store");
    const count = Number(saved?.data.count);
    revalidateTag("megillah-views");
    revalidatePath("/megillah");
    revalidatePath("/megillah/issues");
    revalidatePath(`/megillah/${issue}`);
    return Response.json({ counted: true, count: Number.isFinite(count) ? count : null });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Could not record that view." }, { status: 500 });
  }
}
