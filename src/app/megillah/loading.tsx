export default function MegillahLoading() {
  return (
    <div className="mx-auto w-full max-w-5xl px-6 pb-24">
      <div className="mx-auto max-w-2xl pb-14 pt-10 text-center">
        <div className="mx-auto h-3 w-40 animate-pulse rounded bg-muted" />
        <div className="mx-auto mt-6 h-14 w-64 animate-pulse rounded bg-muted" />
        <div className="mx-auto mt-6 h-4 w-80 animate-pulse rounded bg-muted" />
      </div>
      <div className="mx-auto mt-6 h-12 max-w-2xl animate-pulse rounded-md bg-muted" />
      <div className="mx-auto mt-16 aspect-[8/11] w-full max-w-xs animate-pulse rounded-sm bg-muted" />
      <p className="mt-8 text-center font-sans text-sm text-muted-foreground">Loading the archive…</p>
    </div>
  );
}
