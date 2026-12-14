export default function Initials({ name, className = "h-10 w-10" }: { name: string; className?: string }) {
  const parts = name.split(/\s+/).filter(Boolean);
  const letters = `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
  return (
    <span className={`inline-flex items-center justify-center rounded-full bg-primary font-serif text-sm text-primary-foreground ${className}`} aria-hidden="true">
      {letters}
    </span>
  );
}
