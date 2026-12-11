"use client";

import { useEffect, useState } from "react";
import { decadeSlug } from "~/lib/megillah-public";

export default function DecadeBar({ labels }: { labels: string[] }) {
  const [active, setActive] = useState(labels[0] ?? "");

  useEffect(() => {
    const sections = labels
      .map((label) => document.getElementById(`decade-${decadeSlug(label)}`))
      .filter((node): node is HTMLElement => Boolean(node));
    if (sections.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        const id = visible?.target.id.replace("decade-", "");
        const label = labels.find((item) => decadeSlug(item) === id);
        if (label) setActive(label);
      },
      { rootMargin: "-20% 0px -60% 0px", threshold: [0.1, 0.4] },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [labels]);

  return (
    <nav aria-label="Jump to a decade" className="sticky top-0 z-30 -mx-6 border-y border-border bg-background/95 px-6 py-3 backdrop-blur">
      <ul className="flex gap-2 overflow-x-auto">
        {labels.map((label) => (
          <li key={label}>
            <a
              href={`#decade-${decadeSlug(label)}`}
              className={`eyebrow inline-block whitespace-nowrap rounded-full px-3 py-2 ${
                active === label ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
              aria-current={active === label ? "true" : undefined}
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
