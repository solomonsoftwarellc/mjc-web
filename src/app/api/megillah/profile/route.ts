import { asErrorResponse, json, requireUser } from "~/lib/megillah-server";
import { firestoreCreate, firestoreGet, FirestoreRestError } from "~/lib/firestore-rest";

const USERNAME = /^[A-Za-z0-9_]{3,20}$/;

export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const body = (await request.json()) as { username?: string };
    const username = (body.username ?? "").trim();
    if (!USERNAME.test(username)) {
      return json(
        { error: "Use 3–20 letters, numbers, or underscores." },
        400,
      );
    }
    const lower = username.toLowerCase();
    const existingUser = await firestoreGet("users", user.uid, user.token);
    if (existingUser?.data.username) {
      return json({ username: existingUser.data.username });
    }
    const taken = await firestoreGet("usernames", lower, user.token);
    if (taken && taken.data.uid !== user.uid) {
      return json({ error: "That username is already taken." }, 409);
    }
    if (!taken) {
      try {
        await firestoreCreate("usernames", lower, { uid: user.uid }, user.token);
      } catch (error) {
        if (!(error instanceof FirestoreRestError) || error.code !== "ALREADY_EXISTS") throw error;
        const again = await firestoreGet("usernames", lower, user.token);
        if (again?.data.uid !== user.uid) {
          return json({ error: "That username is already taken." }, 409);
        }
      }
    }
    await firestoreCreate(
      "users",
      user.uid,
      {
        username,
        usernameLower: lower,
        email: user.email ?? "",
        createdAt: new Date(),
      },
      user.token,
    );
    return json({ username });
  } catch (error) {
    return asErrorResponse(error);
  }
}
