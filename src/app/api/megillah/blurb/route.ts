import { asErrorResponse, json, requireAdmin } from "~/lib/megillah-server";
import { firestoreDelete, firestoreSet } from "~/lib/firestore-rest";

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin(request);
    const body = (await request.json()) as { issue?: number; blurb?: string; reset?: boolean };
    const issue = Number(body.issue);
    if (!Number.isInteger(issue) || issue <= 0) return json({ error: "Missing issue." }, 400);
    if (body.reset) {
      await firestoreDelete("megillahBlurbs", String(issue), admin.token);
      return json({ ok: true });
    }
    const blurb = (body.blurb ?? "").trim();
    if (blurb.length > 500) return json({ error: "Keep the blurb under 500 characters." }, 400);
    await firestoreSet(
      "megillahBlurbs",
      String(issue),
      { blurb, updatedAt: new Date().toISOString() },
      admin.token,
    );
    return json({ ok: true, blurb });
  } catch (error) {
    return asErrorResponse(error);
  }
}
