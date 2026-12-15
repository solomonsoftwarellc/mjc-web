import { asErrorResponse, json, requireAdmin } from "~/lib/megillah-server";
import { firestoreQuery } from "~/lib/firestore-rest";

export async function GET(request: Request) {
  try {
    const admin = await requireAdmin(request);
    const rows = await firestoreQuery({
      collectionId: "megillahSubscribers",
      orderBy: { field: "createdAt", direction: "DESCENDING" },
      idToken: admin.token,
    });
    return json({
      subscribers: rows.map((row) => ({
        email: row.data.email ?? row.id,
        name: row.data.name ?? "",
        createdAt: row.data.createdAt ?? "",
      })),
    });
  } catch (error) {
    return asErrorResponse(error);
  }
}
