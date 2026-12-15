import { isListedAdmin } from "./megillah-admins";
import { bearerToken, verifyIdToken, type VerifiedUser } from "./firebase-token";
import { firestoreGet, FirestoreRestError } from "./firestore-rest";

export type Authed = VerifiedUser & { token: string };

export async function requireUser(request: Request): Promise<Authed> {
  const token = bearerToken(request);
  if (!token) {
    throw new Response(JSON.stringify({ error: "Sign in to continue." }), { status: 401 });
  }
  try {
    const user = await verifyIdToken(token);
    return { ...user, token };
  } catch {
    throw new Response(JSON.stringify({ error: "That sign-in expired. Please sign in again." }), {
      status: 401,
    });
  }
}

export async function extraAdminEmails(): Promise<string[]> {
  try {
    const doc = await firestoreGet("config", "admins");
    const emails = doc?.data.emails;
    if (!Array.isArray(emails)) return [];
    return emails.filter((email): email is string => typeof email === "string");
  } catch {
    return [];
  }
}

export async function requireAdmin(request: Request): Promise<Authed> {
  const user = await requireUser(request);
  const extra = await extraAdminEmails();
  if (!user.emailVerified || !isListedAdmin(user.email, extra)) {
    throw new Response(JSON.stringify({ error: "You need to be a Megillah admin to do that." }), {
      status: 403,
    });
  }
  return user;
}

export async function isBlocked(uid: string, token: string) {
  try {
    const doc = await firestoreGet("blockedUsers", uid, token);
    return doc != null;
  } catch (error) {
    if (error instanceof FirestoreRestError && error.status === 404) return false;
    return false;
  }
}

export function json(body: unknown, status = 200) {
  return Response.json(body, { status });
}

export function asErrorResponse(error: unknown) {
  if (error instanceof Response) return error;
  if (error instanceof FirestoreRestError) {
    return json({ error: error.message }, error.status === 409 ? 409 : 400);
  }
  console.error(error);
  return json({ error: "Something went wrong. Please try again." }, 500);
}
