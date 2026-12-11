import { asErrorResponse, json, requireAdmin } from "~/lib/megillah-server";
import { firestoreCreate, firestoreDelete, firestoreQuery } from "~/lib/firestore-rest";

export async function GET(request: Request) {
  try {
    const admin = await requireAdmin(request);
    const rows = await firestoreQuery({
      collectionId: "blockedUsers",
      idToken: admin.token,
    });
    return json({ blocked: rows.map((row) => ({ uid: row.id, ...row.data })) });
  } catch (error) {
    return asErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin(request);
    const body = (await request.json()) as { uid?: string; blocked?: boolean };
    const uid = (body.uid ?? "").trim();
    if (!uid || uid.includes("/")) return json({ error: "Missing user." }, 400);
    if (body.blocked === false) {
      await firestoreDelete("blockedUsers", uid, admin.token);
      return json({ ok: true, blocked: false });
    }
    await firestoreCreate(
      "blockedUsers",
      uid,
      { uid, blockedAt: new Date(), blockedBy: admin.email ?? admin.uid },
      admin.token,
    );
    return json({ ok: true, blocked: true });
  } catch (error) {
    return asErrorResponse(error);
  }
}
