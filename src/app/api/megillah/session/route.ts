import { isListedAdmin } from "~/lib/megillah-admins";
import { asErrorResponse, extraAdminEmails, isBlocked, json, requireUser } from "~/lib/megillah-server";
import { firestoreGet } from "~/lib/firestore-rest";

export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const [profile, blocked, extra] = await Promise.all([
      firestoreGet("users", user.uid, user.token),
      isBlocked(user.uid, user.token),
      extraAdminEmails(),
    ]);
    const username = typeof profile?.data.username === "string" ? profile.data.username : null;
    return json({
      uid: user.uid,
      email: user.email,
      username,
      blocked,
      isAdmin: user.emailVerified && isListedAdmin(user.email, extra),
    });
  } catch (error) {
    return asErrorResponse(error);
  }
}
