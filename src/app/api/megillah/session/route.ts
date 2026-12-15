import { isListedAdmin } from "~/lib/megillah-admins";
import { asErrorResponse, extraAdminEmails, isBlocked, json, requireUser } from "~/lib/megillah-server";
export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const [blocked, extra] = await Promise.all([
      isBlocked(user.uid, user.token),
      extraAdminEmails(),
    ]);
    return json({
      uid: user.uid,
      email: user.email,
      name: user.name,
      blocked,
      isAdmin: user.emailVerified && isListedAdmin(user.email, extra),
    });
  } catch (error) {
    return asErrorResponse(error);
  }
}
