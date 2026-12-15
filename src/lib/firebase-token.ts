import { createRemoteJWKSet, jwtVerify } from "jose";

const PROJECT_ID = "megillah-data";
const JWKS = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);

export type VerifiedUser = {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  /** Firebase `name` claim, the Google/account display name when the provider set one. */
  name: string | null;
};

export async function verifyIdToken(token: string): Promise<VerifiedUser> {
  const { payload } = await jwtVerify(token, JWKS, {
    issuer: `https://securetoken.google.com/${PROJECT_ID}`,
    audience: PROJECT_ID,
  });
  const uid = typeof payload.sub === "string" ? payload.sub : "";
  if (!uid) throw new Error("Token is missing a user id.");
  const email = typeof payload.email === "string" ? payload.email : null;
  const name = typeof payload.name === "string" ? payload.name : null;
  return {
    uid,
    email,
    emailVerified: payload.email_verified === true,
    name,
  };
}

export function bearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  const token = match?.[1]?.trim();
  return token ? token : null;
}
