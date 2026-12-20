export function viewCountOf(counts: Record<string, number>, issue: number): number {
  return counts[String(issue)] ?? 0;
}

export function viewLabel(count: number): string {
  const safe = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  return safe === 1 ? "1 view" : `${safe.toLocaleString("en-US")} views`;
}
