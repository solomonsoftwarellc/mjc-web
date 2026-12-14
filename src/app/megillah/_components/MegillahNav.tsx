"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/megillah", label: "Home" },
  { href: "/megillah/today", label: "Today in Megillah" },
  { href: "/megillah/issues", label: "All issues" },
  { href: "/megillah/sections", label: "Sections" },
  { href: "/megillah/topics", label: "Topics" },
  { href: "/megillah/contributors", label: "Contributors" },
];

export default function MegillahNav() {
  const path = usePathname();
  return (
      <nav aria-label="Megillah sections" className="mt-5 flex flex-wrap gap-2 border-y border-[#e4dccb] py-3">
      {LINKS.map((link) => {
        const active =
          link.href === "/megillah"
            ? path === "/megillah"
            : path === link.href || path.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-full px-3 py-2 text-[11px] font-semibold uppercase tracking-wide ${
              active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function MegillahHeading({
  title,
  lede,
}: {
  title: string;
  lede?: string;
}) {
  return (
    <header className="pt-2 sm:pt-4">
      <p className="eyebrow text-muted-foreground">Mashadi Youth Committee</p>
      <h1 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">{title}</h1>
      <div className="mt-4 h-px w-16 bg-brand" aria-hidden="true" />
      {lede && <p className="mt-3 max-w-2xl text-lg leading-relaxed text-muted-foreground">{lede}</p>}
      <MegillahNav />
    </header>
  );
}
