"use client";

import { useState } from "react";
import { useMegillah } from "./MegillahProviders";

export default function LikeButton({
  issue,
  initialCount,
  prominent = false,
  align = "center",
}: {
  issue: number;
  initialCount: number;
  prominent?: boolean;
  align?: "center" | "start";
}) {
  const { likedIssues, runWithAccount, toggleLike, session } = useMegillah();
  const [count, setCount] = useState(initialCount);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const liked = likedIssues.has(issue);

  function press(event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    setError(null);
    if (session?.blocked) {
      setError("This account can’t like issues.");
      return;
    }
    runWithAccount(() => {
      setBusy(true);
      void toggleLike(issue)
        .then((next) => {
          setCount((current) => Math.max(0, current + (next ? 1 : -1)));
        })
        .catch((reason: unknown) => {
          setError(reason instanceof Error ? reason.message : "Could not update the like.");
        })
        .finally(() => setBusy(false));
    });
  }

  return (
    <div className={prominent ? "" : `mt-2 ${align === "start" ? "text-left" : "text-center"}`}>
      <button
        type="button"
        onClick={press}
        disabled={busy}
        aria-pressed={liked}
        className={`inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 font-sans text-sm text-muted-foreground transition-colors hover:text-foreground disabled:opacity-60 ${
          liked ? "border-brand/40 bg-brand/5 text-foreground" : "bg-background"
        } ${prominent ? "h-10 px-4" : ""}`}
      >
        <Heart filled={liked} />
        <span>{count}</span>
        <span className="sr-only">{liked ? "Unlike this issue" : "Like this issue"}</span>
      </button>
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}

function Heart({ filled }: { filled: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className={filled ? "fill-brand text-brand" : "fill-none"}>
      <path
        d="M12 20s-7-4.4-7-9.1C5 8 6.8 6.2 9.1 6.2c1.3 0 2.4.6 2.9 1.6.5-1 1.6-1.6 2.9-1.6 2.3 0 4.1 1.8 4.1 4.7C19 15.6 12 20 12 20z"
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
}
