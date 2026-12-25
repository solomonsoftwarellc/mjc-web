"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "~/components/Logo";

const LINKS = [
  { href: "/megillah", label: "Home" },
  { href: "/megillah/issues", label: "All issues" },
  { href: "/megillah/sections", label: "By Section" },
  { href: "/megillah/today", label: "This Month in Megillah" },
  { href: "/megillah/contributors", label: "Contributors" },
];

function linkActive(path: string, href: string) {
  return href === "/megillah" ? path === "/megillah" : path === href || path.startsWith(`${href}/`);
}

/** One solid blue bar: logo on the left, Megillah links on the right. */
export default function MegillahNav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [path]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="bg-primary text-primary-foreground">
      <div className="flex w-full items-center justify-between gap-4 px-5 py-3 sm:px-8">
        <Link href="/" aria-label="mashadi.io home" className="shrink-0">
          <Logo className="text-2xl text-primary-foreground sm:text-3xl" />
        </Link>
        <nav aria-label="Megillah sections" className="hidden items-center gap-1 lg:flex">
          {LINKS.map((link) => {
            const active = linkActive(path, link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`px-2.5 py-2 text-[12px] font-bold uppercase tracking-[0.12em] ${
                  active ? "text-white" : "text-white/80 hover:text-white"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-white/40 text-white lg:hidden"
          aria-expanded={open}
          aria-controls="megillah-mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? (
            <span aria-hidden="true" className="text-xl leading-none">
              ×
            </span>
          ) : (
            <span aria-hidden="true" className="flex flex-col gap-1.5">
              <span className="block h-0.5 w-4 bg-white" />
              <span className="block h-0.5 w-4 bg-white" />
              <span className="block h-0.5 w-4 bg-white" />
            </span>
          )}
        </button>
      </div>
      {open && (
        <nav id="megillah-mobile-nav" aria-label="Megillah sections" className="border-t border-white/10 bg-primary lg:hidden">
          {LINKS.map((link) => {
            const active = linkActive(path, link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`block border-b border-white/10 px-5 py-3.5 text-[13px] font-bold uppercase tracking-[0.14em] ${
                  active ? "text-white" : "text-white/90"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      )}
      <div className="h-1 bg-brand" aria-hidden="true" />
    </header>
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
    <header className="pt-6 sm:pt-8">
      <p className="eyebrow text-muted-foreground">Mashadi Youth Committee</p>
      <h1 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">{title}</h1>
      <div className="mt-4 h-px w-16 bg-brand" aria-hidden="true" />
      {lede && <p className="mt-3 max-w-2xl text-lg leading-relaxed text-muted-foreground">{lede}</p>}
    </header>
  );
}
