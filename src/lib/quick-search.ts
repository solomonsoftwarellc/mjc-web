import index from "../../data/megillah-quick-index.json";
import { fold } from "./megillah-text";

export type QuickPerson = { slug: string; name: string; maiden: string; aliases: string[] };
export type QuickIssue = { issue: number; date: string };

export const quickIndex = index as { people: QuickPerson[]; issues: QuickIssue[] };

export type QuickHit = {
  people: QuickPerson[];
  issues: QuickIssue[];
};

const ISSUE_QUERY = /^(?:issue\s*)?#?\s*(\d{1,3})$/i;

/** Client-side name and issue lookup. No article text. */
export function quickSearch(query: string, source = quickIndex): QuickHit {
  const q = query.replace(/\s+/g, " ").trim();
  if (!q) return { people: [], issues: [] };
  const folded = fold(q);
  const issueMatch = ISSUE_QUERY.exec(q);
  const digits = issueMatch?.[1] ?? (/^\d{1,3}$/.test(q) ? q : "");
  const issues = digits
    ? source.issues.filter((item) => String(item.issue) === digits || (digits.length < 3 && String(item.issue).startsWith(digits))).slice(0, 8)
    : [];
  const people = source.people
    .filter((person) => namesOf(person).some((name) => fold(name).includes(folded)))
    .slice(0, 8);
  return { people, issues };
}

function namesOf(person: QuickPerson): string[] {
  const maiden = person.maiden.trim();
  return [person.name, ...(maiden ? [maiden, `${person.name.split(" ")[0] ?? ""} ${maiden}`] : []), ...person.aliases];
}
