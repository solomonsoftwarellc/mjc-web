"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Initials from "../../_components/Initials";
import { lastName } from "~/lib/megillah-contributors";

export type ContributorRow = {
  slug: string;
  name: string;
  count: number;
  firstYear: number | null;
  lastYear: number | null;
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
    const name = person.name.toLowerCase();
    if (query && !name.includes(query.trim().toLowerCase())) return false;
    if (letter && lastName(person.name)[0]?.toUpperCase() !== letter) return false;
    return true;
  });
  return (
    <div className="mt-8">
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Find a contributor"
        aria-label="Find a contributor"
        className="h-12 w-full rounded-md border border-input bg-background px-4 font-sans"
      />
      <nav aria-label="Jump to a letter" className="mt-4 flex flex-wrap gap-1">
        <button type="button" onClick={() => setLetter("")} className={`rounded px-2 py-1 font-sans text-xs ${letter === "" ? "bg-primary text-primary-foreground" : ""}`}>All</button>
        {letters.map((item) => (
          <a key={item} href={`#letter-${item}`} onClick={() => setLetter(item)} className={`rounded px-2 py-1 font-sans text-xs ${letter === item ? "bg-primary text-primary-foreground" : "hover:bg-secondary"}`}>
            {item}
          </a>
        ))}
      </nav>
      <ul className="mt-6 divide-y divide-[#e4dccb]">
        {shown.map((person) => {
          const initial = lastName(person.name)[0]?.toUpperCase() ?? "";
          const years = person.firstYear && person.lastYear ? `${person.firstYear}–${person.lastYear}` : "Years not recorded";
          return (
            <li key={person.slug} id={letter === initial ? `letter-${initial}` : undefined} className="flex items-center gap-4 py-3">
              <Initials name={person.name} />
              <div className="min-w-0 flex-1">
                <Link href={`/megillah/contributors/${person.slug}`} className="font-serif text-xl hover:text-brand">{person.name}</Link>
                <p className="font-sans text-sm text-muted-foreground">
                  {person.count} {person.count === 1 ? "article" : "articles"} · {years}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
      {shown.length === 0 && <p className="mt-6 text-muted-foreground">No contributor by that name.</p>}
    </div>
  );
}
