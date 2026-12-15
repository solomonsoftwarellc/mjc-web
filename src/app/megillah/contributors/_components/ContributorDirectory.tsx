"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Portrait } from "../../_components/ContributorEditor";
import { lastName, yearsActiveLabel } from "~/lib/megillah-contributors";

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
    const name = `${person.name} ${person.maidenName ?? ""}`.toLowerCase();
    if (query && !name.includes(query.trim().toLowerCase())) return false;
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
          <ul className="mt-2 divide-y divide-[#e7e0d2] border-y border-[#e7e0d2] sm:mt-4 sm:grid sm:grid-cols-2 sm:gap-4 sm:divide-y-0 sm:border-0 xl:grid-cols-3">
            {group.people.map((person) => {
              const years = yearsActiveLabel(person.firstYear, person.lastYear);
              const count = `${person.count} ${person.count === 1 ? "article" : "articles"}`;
              return (
                <li key={person.slug} className="sm:megillah-card">
                  <Link href={`/megillah/contributors/${person.slug}`} className="flex items-baseline justify-between gap-3 py-2 hover:text-brand sm:h-full sm:items-start sm:gap-3 sm:p-4 sm:hover:bg-[#f7f3ea] sm:hover:text-inherit">
                    <Portrait name={person.name} photoPath={person.photoPath} className="hidden h-14 w-14 shrink-0 sm:block" />
                    <span className="min-w-0 sm:flex-1">
                      <span className="block font-serif text-lg leading-tight sm:text-xl">{person.name}</span>
                      {person.maidenName && (
                        <span className="mt-0.5 hidden font-sans text-xs text-muted-foreground sm:block">née {person.maidenName.split(" ").pop()}</span>
                      )}
                      <span className="mt-1 hidden font-sans text-sm text-muted-foreground sm:block">
                        {count} · {years}
                      </span>
                    </span>
                    <span className="shrink-0 font-sans text-xs text-muted-foreground sm:hidden">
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
