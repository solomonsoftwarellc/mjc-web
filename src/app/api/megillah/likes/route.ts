import { asErrorResponse, isBlocked, json, requireUser } from "~/lib/megillah-server";
import {
  firestoreCreate,
  firestoreDelete,
  firestoreGet,
  firestoreQuery,
} from "~/lib/firestore-rest";

function issueNumber(value: unknown) {
  const issue = Number(value);
  return Number.isInteger(issue) && issue > 0 && issue < 10000 ? issue : null;
}

export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const rows = await firestoreQuery({
      collectionId: "megillahLikes",
      where: { field: "uid", value: user.uid },
      idToken: user.token,
    });
    return json({
      issues: rows
        .map((row) => Number(row.data.issue))
        .filter((issue) => Number.isFinite(issue)),
    });
  } catch (error) {
    return asErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const body = (await request.json()) as { issue?: number };
    const issue = issueNumber(body.issue);
    if (!issue) return json({ error: "Missing issue." }, 400);
    if (await isBlocked(user.uid, user.token)) {
      return json({ error: "This account can’t like issues." }, 403);
    }
    const profile = await firestoreGet("users", user.uid, user.token);
    if (!profile?.data.username) {
      return json({ error: "Choose a username before liking." }, 400);
    }
    const id = `${issue}_${user.uid}`;
    const existing = await firestoreGet("megillahLikes", id, user.token);
    if (existing) {
      await firestoreDelete("megillahLikes", id, user.token);
      return json({ liked: false });
    }
    await firestoreCreate(
      "megillahLikes",
      id,
      { uid: user.uid, issue, createdAt: new Date() },
      user.token,
    );
    return json({ liked: true });
  } catch (error) {
    return asErrorResponse(error);
  }
}
