/** Name shown on a comment: the account display name, otherwise the email before the @. */
export function publicAccountName(input: {
  displayName?: string | null;
  name?: string | null;
  email?: string | null;
}): string {
  const preferred = [input.displayName, input.name]
    .map((value) => (typeof value === "string" ? value.trim() : ""))
    .find((value) => value.length > 0);
  if (preferred) return preferred.slice(0, 80);
  const email = (input.email ?? "").trim();
  const at = email.indexOf("@");
  const local = at > 0 ? email.slice(0, at).trim() : "";
  if (local) return local.slice(0, 80);
  return "Member";
}
