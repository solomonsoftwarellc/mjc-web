"use client";

import { useState } from "react";
import Link from "next/link";
import type { ThrowbackItem } from "~/lib/megillah-text";

type Shown = ThrowbackItem & { pageUrl?: string | null; coverUrl?: string | null };

export default function Throwback({
  items,
  fallback,
  socialText,
  page = false,
}: {
  items: Shown[];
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
    <section aria-label="This Month in Megillah history" className={page ? "mt-10" : "mt-20 border-t border-border pt-10"}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-brand">{fallback ? "From the archive" : "This Month in Megillah history"}</p>
          <h2 className="megillah-rule mt-2 font-serif text-4xl">
            {fallback ? "A throwback while this month is quiet" : "This month, in earlier years"}
          </h2>
        </div>
        <button type="button" onClick={() => void copy()} className="eyebrow text-muted-foreground hover:text-foreground">
          {copied ? "Copied" : "Copy for a social post"}
        </button>
      </div>
      <ul className={page ? "mt-8 space-y-5" : "mt-8 grid gap-4 sm:grid-cols-2"}>
        {items.map((item) => (
          <li key={`${item.kind}-${item.issue}-${item.page}-${item.title}`} className="megillah-card overflow-hidden">
            <div className={page ? "flex flex-col sm:flex-row" : "p-5"}>
              {page && <ThrowbackPicture item={item} />}
              <div className={page ? "p-5" : ""}>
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
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ThrowbackPicture({ item }: { item: Shown }) {
  const [src, setSrc] = useState(item.pageUrl ?? item.coverUrl ?? "");
  if (!src) return null;
  return (
    <Link href={`/megillah/${item.issue}?page=${item.page}`} className="block shrink-0 sm:w-52">
      {/* Page JPEG rendered at ingest. The cover is only a fallback. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        loading="lazy"
        className="block h-auto max-h-72 w-full max-w-full object-contain sm:max-w-[13rem]"
        onError={() => {
          if (item.coverUrl && src !== item.coverUrl) setSrc(item.coverUrl);
        }}
      />
    </Link>
  );
}
