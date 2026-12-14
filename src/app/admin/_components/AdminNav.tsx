import Link from "next/link";

const LINKS: [string, string][] = [
  ["/admin", "Issues"],
  ["/admin/articles", "Articles"],
  ["/admin/topics", "Topics"],
  ["/admin/contributors", "Contributors"],
  ["/admin/comments", "Comments"],
];

export default function AdminNav({ current }: { current: string }) {
  return (
    <nav aria-label="Admin" className="mb-6 flex flex-wrap gap-2">
      {LINKS.map(([href, label]) => (
        <Link
          key={href}
          href={href}
          aria-current={current === href ? "page" : undefined}
          className={`rounded-full px-3 py-1.5 font-sans text-xs font-semibold uppercase tracking-wide ${
            current === href ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
