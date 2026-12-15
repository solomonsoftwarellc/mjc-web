"use client";

import { useEffect, useState } from "react";
import { Button } from "~/components/ui/button";
import { useMegillah } from "./MegillahProviders";

type Comment = {
  id: string;
  username?: string;
  text?: string;
  createdAt?: string;
  uid?: string;
};

export default function Comments({ issue }: { issue: number }) {
  const { user, session, openAuth, authFetch } = useMegillah();
  const [comments, setComments] = useState<Comment[]>([]);
  const [text, setText] = useState("");
  const [company, setCompany] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function load() {
    void fetch(`/api/megillah/comments?issue=${issue}`)
      .then((response) => response.json())
      .then((body: { comments?: Comment[] }) => setComments(body.comments ?? []))
      .catch(() => setComments([]));
  }

  useEffect(load, [issue]);

  async function post(event: React.FormEvent) {
    event.preventDefault();
    if (!user) {
      openAuth();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await authFetch("/api/megillah/comments", {
        method: "POST",
        body: JSON.stringify({ issue, text, company }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(body.error ?? "Could not post that comment.");
        return;
      }
      setText("");
      load();
    } catch {
      setError("Could not post that comment.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this comment?")) return;
    const response = await authFetch(`/api/megillah/comments/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (response.ok) setComments((current) => current.filter((comment) => comment.id !== id));
  }

  return (
    <section aria-label="Comments" className="mt-16 border-t border-border pt-10">
      <h2 className="font-serif text-4xl">Comments</h2>
      {!user && (
        <button type="button" onClick={openAuth} className="mt-4 font-sans text-sm text-brand">
          Sign in to comment
        </button>
      )}
      {user && session?.username && (
        <form onSubmit={(event) => void post(event)} className="mt-6 grid gap-3 font-sans">
          <p className="text-sm text-muted-foreground">Posting as {session.username}</p>
          <label className="sr-only" htmlFor={`comment-${issue}`}>
            Comment
          </label>
          <textarea
            id={`comment-${issue}`}
            required
            maxLength={2000}
            value={text}
            onChange={(event) => setText(event.target.value)}
            className="min-h-28 rounded-md border border-input bg-background px-3 py-2 text-base"
          />
          <label className="absolute left-[-9999px]" aria-hidden="true">
            Company
            <input value={company} onChange={(event) => setCompany(event.target.value)} tabIndex={-1} autoComplete="off" />
          </label>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={busy || session.blocked} className="h-11 w-fit">
            {session.blocked ? "Comments are turned off for this account" : busy ? "Posting…" : "Post comment"}
          </Button>
        </form>
      )}
      {user && !session?.username && (
        <p className="mt-4 text-sm text-muted-foreground">Choose a username to comment.</p>
      )}
      <ul className="mt-8 divide-y divide-border">
        {comments.length === 0 && <li className="py-6 text-muted-foreground">Be the first to comment.</li>}
        {comments.map((comment) => (
          <li key={comment.id} className="py-5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-serif text-xl">{comment.username}</p>
              <p className="font-sans text-xs text-muted-foreground">
                {comment.createdAt ? new Date(comment.createdAt).toLocaleString() : ""}
              </p>
            </div>
            <p className="mt-2 whitespace-pre-wrap font-sans text-base leading-relaxed">{comment.text}</p>
            {session?.isAdmin && (
              <button type="button" onClick={() => void remove(comment.id)} className="mt-2 font-sans text-sm text-destructive">
                Delete
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
