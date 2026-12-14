"use client";

import { useState } from "react";
import Link from "next/link";
import type { ThrowbackItem } from "~/lib/megillah-text";

export default function Throwback({
  items,
  fallback,
  socialText,
  page = false,
}: {
  items: ThrowbackItem[];
  fallback: boolean;
  socialText: string;
  page?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  if (items.length === 0) return null;

  async function copy() {
    try {
      await navigator.clipboard.writeText(socialText);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section aria-label="Today in Megillah history" className={page ? "mt-10" : "mt-20 border-t border-border pt-10"}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-brand">{fallback ? "From the archive" : "Today in Megillah history"}</p>
          <h2 className="mt-2 font-serif text-4xl">
            {fallback ? "A throwback while this month is quiet" : "This month, in earlier years"}
          </h2>
        </div>
        <button type="button" onClick={() => void copy()} className="eyebrow text-muted-foreground hover:text-foreground">
          {copied ? "Copied" : "Copy for a social post"}
        </button>
      </div>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {items.map((item) => (
          <li key={`${item.kind}-${item.issue}-${item.page}-${item.title}`} className="border border-border bg-card p-5">
            <p className="eyebrow text-muted-foreground">
              Issue {item.issue}
              {item.year ? ` · ${item.year}` : ""} · {item.dateLabel}
            </p>
            <h3 className="mt-2 font-serif text-2xl">
              <Link href={`/megillah/${item.issue}?page=${item.page}`} className="hover:text-brand">
                {item.title}
              </Link>
            </h3>
            {item.detail && <p className="mt-2 text-muted-foreground">{item.detail}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
