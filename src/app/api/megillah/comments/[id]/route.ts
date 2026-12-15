import { asErrorResponse, json, requireAdmin } from "~/lib/megillah-server";
import { firestoreDelete } from "~/lib/firestore-rest";

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } },
) {
  try {
    const admin = await requireAdmin(request);
    const id = params.id;
    if (!id || id.includes("/")) return json({ error: "Missing comment." }, 400);
    await firestoreDelete("megillahComments", id, admin.token);
    return json({ ok: true });
  } catch (error) {
    return asErrorResponse(error);
  }
}
