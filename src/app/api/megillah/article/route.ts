import { SUBJECT_TAGS } from "~/lib/megillah-public";
import { asErrorResponse, json, requireAdmin } from "~/lib/megillah-server";
import { firestoreSet } from "~/lib/firestore-rest";

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin(request);
    const body = (await request.json()) as {
      id?: string;
      issue?: number;
      title?: string;
      authors?: string[];
      tags?: string[];
      people?: string[];
    };
    const id = (body.id ?? "").trim();
    const issue = Number(body.issue);
    const title = (body.title ?? "").trim();
    if (!id || id.includes("/") || !Number.isInteger(issue) || !title) {
      return json({ error: "That article record is incomplete." }, 400);
    }
    const tags = (body.tags ?? []).filter((tag) =>
      (SUBJECT_TAGS as readonly string[]).includes(tag),
    );
    const authors = (body.authors ?? []).map((name) => name.trim()).filter(Boolean).slice(0, 12);
    const people = (body.people ?? []).map((name) => name.trim()).filter(Boolean).slice(0, 80);
    await firestoreSet(
      "megillahArticleEdits",
      id,
      { issue, title, authors, tags, people, editedAt: new Date().toISOString() },
      admin.token,
    );
    return json({ ok: true });
  } catch (error) {
    return asErrorResponse(error);
  }
}
