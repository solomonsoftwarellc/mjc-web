/**
 * A snippet is shown only when it reads as prose. Garbage OCR is hidden:
 * better no text than a broken line.
 */
export function legibleSnippet(value: string | null | undefined): string {
  const text = (value ?? "").replace(/\s+/g, " ").trim();
  return isLegibleSnippet(text) ? text : "";
}

export function isLegibleSnippet(text: string): boolean {
  if (!text || text.length < 24) return false;
  const junk = text.match(/[|=#¢_~^\\<>{}[\]@*]/g) ?? [];
  if (junk.length > 0) return false;
  const tokens = text.split(/[^A-Za-z']+/).filter(Boolean);
  if (tokens.length < 6) return false;
  const good = tokens.filter(isDictionaryWord);
  if (good.length < 5) return false;
  return good.length / tokens.length >= 0.7;
}

function isDictionaryWord(word: string): boolean {
  const letters = word.toLowerCase().replace(/'/g, "");
  if (letters.length < 2 || letters.length > 18) return false;
  if (!/[aeiouy]/.test(letters)) return false;
  if (/[bcdfghjklmnpqrstvwxz]{5,}/.test(letters)) return false;
  return true;
}
