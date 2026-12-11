/** Seed moderators. Extra addresses can be added with MEGILLAH_ADMIN_EMAILS or Firestore config/admins. */
export const DEFAULT_MEGILLAH_ADMINS = [
  "adam@mashadiyouth.org",
  "adam.etessami@gmail.com",
] as const;

export function envAdminEmails(): string[] {
  const raw = process.env.MEGILLAH_ADMIN_EMAILS ?? "";
  return raw
    .split(/[,;\s]+/)
    .map((email) => email.trim().toLowerCase())
    .filter((email) => email.includes("@"));
}

export function isListedAdmin(email: string | null | undefined, extra: string[] = []) {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  const allowed = new Set<string>([
    ...DEFAULT_MEGILLAH_ADMINS,
    ...envAdminEmails(),
    ...extra.map((item) => item.toLowerCase()),
  ]);
  return allowed.has(normalized);
}
