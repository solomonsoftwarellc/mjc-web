export default function IssueLoading() {
  return (
    <div className="mx-auto w-full max-w-5xl px-6 pb-24 pt-10">
      <div className="h-3 w-24 animate-pulse rounded bg-muted" />
      <div className="mt-6 h-12 w-48 animate-pulse rounded bg-muted" />
      <div className="mt-10 h-[60vh] animate-pulse rounded-sm bg-muted" />
      <p className="mt-6 text-center font-sans text-sm text-muted-foreground">Opening this issue…</p>
    </div>
  );
}
