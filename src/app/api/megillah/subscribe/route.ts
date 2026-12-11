import { z } from "zod";
import { json } from "~/lib/megillah-server";
import { firestoreCreate, FirestoreRestError } from "~/lib/firestore-rest";

const bodySchema = z.object({
  email: z.string().trim().email().max(200),
  name: z.string().trim().max(80).optional().default(""),
  website: z.string().optional().default(""),
});

export async function POST(request: Request) {
  let payload: z.infer<typeof bodySchema>;
  try {
    payload = bodySchema.parse(await request.json());
  } catch {
    return json({ error: "Enter a valid email address." }, 400);
  }
  if (payload.website) return json({ ok: true, already: false });
  const email = payload.email.toLowerCase();
  try {
    await firestoreCreate("megillahSubscribers", email, {
      email,
      name: payload.name,
      createdAt: new Date(),
    });
  } catch (error) {
    if (error instanceof FirestoreRestError && (error.code === "ALREADY_EXISTS" || error.status === 409)) {
      return json({ ok: true, already: true });
    }
    console.error(error);
    return json({ error: "We couldn’t save that signup. Please try again." }, 500);
  }
  return json({ ok: true, already: false });
}
