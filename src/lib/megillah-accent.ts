import accents from "../../data/megillah-accents.json";

const FALLBACK = "#0d224f";
const stored = accents as Record<string, string>;

/** Cover line color. An admin value on the issue replaces the precomputed one. */
export function accentFor(issue: number, override?: string | null): string {
  const trimmed = override?.trim() ?? "";
  const fromFile = stored[String(issue)];
  const chosen = trimmed.length > 0 ? trimmed : (fromFile ?? FALLBACK);
  return /^#[0-9a-fA-F]{6}$/.test(chosen) ? chosen : FALLBACK;
}
