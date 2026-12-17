"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Portrait } from "../../_components/ContributorEditor";
import { lastName, yearsActiveLabel } from "~/lib/megillah-contributors";
import { quickIndex } from "~/lib/quick-search";
import { fold } from "~/lib/megillah-text";

export type TopicChip = { slug: string; name: string; color: string };

export type ContributorRow = {
  slug: string;
  name: string;
  maidenName?: string;
  count: number;
  firstYear: number | null;
  lastYear: number | null;
  photoPath: string;
  topics: TopicChip[];
};

const indexed = new Map(quickIndex.people.map((person) => [person.slug, person]));

function directoryNameMatches(person: ContributorRow, query: string): boolean {
  const extra = indexed.get(person.slug);
  const haystack = [person.name, person.maidenName ?? "", ...(extra?.aliases ?? []), extra?.maiden ?? ""].join(" ");
  return fold(haystack).includes(fold(query.trim()));
}

export default function ContributorDirectory({ people }: { people: ContributorRow[] }) {
  const [query, setQuery] = useState("");
  const [letter, setLetter] = useState("");
  const letters = useMemo(() => {
    const found = new Set<string>();
    for (const person of people) {
      const initial = lastName(person.name)[0]?.toUpperCase();
      if (initial && /[A-Z]/.test(initial)) found.add(initial);
    }
    return [...found].sort();
  }, [people]);
  const shown = people.filter((person) => {
    if (query && !directoryNameMatches(person, query)) return false;
    if (letter && lastName(person.name)[0]?.toUpperCase() !== letter) return false;
    return true;
  });
  const groups = letters
    .map((initial) => ({
      initial,
      people: shown.filter((person) => lastName(person.name)[0]?.toUpperCase() === initial),
    }))
    .filter((group) => group.people.length > 0);

  return (
    <div className="mt-8">
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Find a contributor"
        aria-label="Find a contributor"
        className="h-12 w-full rounded-md border border-input bg-[#fffdf8] px-4 font-sans shadow-sm"
      />
      <nav aria-label="Jump to a letter" className="mt-4 flex flex-wrap gap-1">
        <button type="button" onClick={() => setLetter("")} className={`rounded-full px-2.5 py-1 font-sans text-xs ${letter === "" ? "bg-primary text-primary-foreground" : "hover:bg-secondary"}`}>
          All
        </button>
        {letters.map((item) => (
          <a
            key={item}
            href={`#letter-${item}`}
            onClick={() => setLetter("")}
            className="rounded-full px-2.5 py-1 font-sans text-xs hover:bg-secondary"
          >
            {item}
          </a>
        ))}
      </nav>
      {groups.map((group) => (
        <section key={group.initial} id={`letter-${group.initial}`} className="mt-8 scroll-mt-24">
          <h2 className="megillah-rule font-serif text-2xl">{group.initial}</h2>
          <ul className="mt-3 divide-y divide-[#d9cfba] border-y border-[#d9cfba]">
            {group.people.map((person) => {
              const years = yearsActiveLabel(person.firstYear, person.lastYear);
              const count = `${person.count} ${person.count === 1 ? "article" : "articles"}`;
              return (
                <li key={person.slug} className="bg-[#faf7f0] transition-colors hover:bg-[#fdfbf6]">
                  <Link
                    href={`/megillah/contributors/${person.slug}`}
                    className="flex w-full items-center gap-3 px-3 py-3 hover:text-brand sm:gap-4 sm:px-4"
                  >
                    <Portrait name={person.name} photoPath={person.photoPath} className="hidden h-12 w-12 shrink-0 sm:block" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-serif text-lg leading-tight sm:text-xl">{person.name}</span>
                      {person.maidenName && (
                        <span className="mt-0.5 block font-sans text-xs text-muted-foreground">née {person.maidenName.split(" ").pop()}</span>
                      )}
                    </span>
                    <span className="shrink-0 text-right font-sans text-xs text-muted-foreground sm:text-sm">
                      {count} · {years}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {shown.length === 0 && <p className="mt-6 text-muted-foreground">No contributor by that name.</p>}
    </div>
  );
}
