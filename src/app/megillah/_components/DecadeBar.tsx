"use client";

import { useEffect, useState, type ReactNode } from "react";
import { decadeSlug } from "~/lib/megillah-public";

export default function DecadeBar({ labels, end }: { labels: string[]; end?: ReactNode }) {
  const [active, setActive] = useState(labels[0] ?? "");

  useEffect(() => {
    const update = () => {
      const marker = window.scrollY + 96;
      let current = labels[0] ?? "";
      for (const label of labels) {
        const section = visibleDecade(label);
        if (section && section.offsetTop <= marker) current = label;
      }
      setActive(current);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [labels]);

  return (
    <nav aria-label="Jump to a decade" className="sticky top-0 z-30 -mx-6 flex items-center border-y border-border bg-background/95 backdrop-blur">
      <ul className="flex min-w-0 flex-1 gap-1 overflow-x-auto px-4 py-2 [scrollbar-width:thin] sm:gap-2 sm:px-6">
        {labels.map((label) => (
          <li key={label} className="shrink-0">
            <a
              href={`#decade-${decadeSlug(label)}`}
              onClick={(event) => {
                const section = visibleDecade(label);
                if (!section) return;
                event.preventDefault();
                section.scrollIntoView({ behavior: "smooth", block: "start" });
                window.history.replaceState(null, "", `#${section.id}`);
              }}
              className={`inline-block whitespace-nowrap rounded-full px-2.5 py-2 text-[10px] font-semibold uppercase tracking-wide sm:px-3 sm:text-[11px] sm:tracking-[0.22em] ${
                active === label ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
              aria-current={active === label ? "true" : undefined}
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
      {end}
    </nav>
  );
}

/** The list and the desktop grid each have a decade section. Follow the one on screen. */
function visibleDecade(label: string): HTMLElement | null {
  const slug = decadeSlug(label);
  const nodes = [`decade-${slug}`, `decade-${slug}-grid`]
    .map((id) => document.getElementById(id))
    .filter((node): node is HTMLElement => node != null);
  return nodes.find((node) => node.getClientRects().length > 0) ?? nodes[0] ?? null;
}
