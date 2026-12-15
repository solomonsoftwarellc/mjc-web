import { asErrorResponse, isBlocked, json, requireAdmin, requireUser } from "~/lib/megillah-server";
import {
  firestoreCreate,
  firestoreGet,
  firestoreQuery,
  FirestoreRestError,
} from "~/lib/firestore-rest";

function issueNumber(value: unknown) {
  const issue = Number(value);
  return Number.isInteger(issue) && issue > 0 && issue < 10000 ? issue : null;
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    if (url.searchParams.get("scope") === "recent") {
      const admin = await requireAdmin(request);
      const rows = await firestoreQuery({
        collectionId: "megillahComments",
        orderBy: { field: "createdAt", direction: "DESCENDING" },
        limit: 60,
        idToken: admin.token,
      });
      return json({
        comments: rows.map((row) => ({ id: row.id, ...row.data })),
      });
    }
    const issue = issueNumber(url.searchParams.get("issue"));
    if (!issue) return json({ error: "Missing issue." }, 400);
    const rows = await firestoreQuery({
      collectionId: "megillahComments",
      where: { field: "issue", value: issue },
    });
    const comments = rows
      .map((row) => ({
        id: row.id,
        ...row.data,
        createdAt: String(row.data.createdAt ?? ""),
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return json({ comments });
  } catch (error) {
    return asErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const body = (await request.json()) as { issue?: number; text?: string; company?: string };
    if (body.company) return json({ ok: true });
    const issue = issueNumber(body.issue);
    const text = (body.text ?? "").trim();
    if (!issue) return json({ error: "Missing issue." }, 400);
    if (text.length < 1 || text.length > 2000) {
      return json({ error: "Comments need to be under 2,000 characters." }, 400);
    }
    if ((text.match(/https?:\/\//gi) ?? []).length > 2) {
      return json({ error: "Please keep links to a minimum." }, 400);
    }
    if (await isBlocked(user.uid, user.token)) {
      return json({ error: "This account can’t comment." }, 403);
    }
    const profile = await firestoreGet("users", user.uid, user.token);
    const username = typeof profile?.data.username === "string" ? profile.data.username : "";
    if (!username) return json({ error: "Choose a username before commenting." }, 400);
    const bucket = Math.floor(Date.now() / 30000);
    const id = `${user.uid}_${bucket}`;
    try {
      await firestoreCreate(
        "megillahComments",
        id,
        { uid: user.uid, username, issue, text, createdAt: new Date() },
        user.token,
      );
    } catch (error) {
      if (error instanceof FirestoreRestError && error.code === "ALREADY_EXISTS") {
        return json({ error: "Please wait a moment before commenting again." }, 429);
      }
      throw error;
    }
    return json({ ok: true, comment: { id, username, issue, text, createdAt: new Date().toISOString() } });
  } catch (error) {
    return asErrorResponse(error);
  }
}
