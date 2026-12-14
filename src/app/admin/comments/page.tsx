"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "firebaseConfig";
import { Button } from "~/components/ui/button";
import AdminNav from "../_components/AdminNav";

type Comment = {
  id: string;
  issue?: number;
  username?: string;
  uid?: string;
  text?: string;
  createdAt?: string;
};

type Subscriber = { email: string; name: string; createdAt: string };
type Blocked = { uid: string };

async function authed(user: User, url: string, init?: RequestInit) {
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${await user.getIdToken()}`);
  if (init?.body) headers.set("Content-Type", "application/json");
  return fetch(url, { ...init, headers });
}

export default function AdminCommentsPage() {
  const [user, setUser] = useState<User | null>(null);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [subscribers, setSubscribers] = useState<Subscriber[] | null>(null);
  const [blocked, setBlocked] = useState<Blocked[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => onAuthStateChanged(auth, setUser), []);

  useEffect(() => {
    if (!user) return;
    void (async () => {
      const [commentRes, subRes, blockRes] = await Promise.all([
        authed(user, "/api/megillah/comments?scope=recent"),
        authed(user, "/api/megillah/subscribers"),
        authed(user, "/api/megillah/block"),
      ]);
      if (commentRes.status === 403 || subRes.status === 403) {
        setError("This account is signed in, but it isn’t on the Megillah admin list.");
        setComments([]);
        setSubscribers([]);
        return;
      }
      const commentBody = (await commentRes.json()) as { comments?: Comment[]; error?: string };
      const subBody = (await subRes.json()) as { subscribers?: Subscriber[] };
      const blockBody = (await blockRes.json()) as { blocked?: Blocked[] };
      if (!commentRes.ok) setError(commentBody.error ?? "Could not load comments.");
      setComments(commentBody.comments ?? []);
      setSubscribers(subBody.subscribers ?? []);
      setBlocked(blockBody.blocked ?? []);
    })();
  }, [user]);

  async function remove(id: string) {
    if (!user || !window.confirm("Delete this comment?")) return;
    const response = await authed(user, `/api/megillah/comments/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (response.ok) setComments((current) => (current ?? []).filter((comment) => comment.id !== id));
  }

  async function block(uid: string, next: boolean) {
    if (!user) return;
    const response = await authed(user, "/api/megillah/block", {
      method: "POST",
      body: JSON.stringify({ uid, blocked: next }),
    });
    if (!response.ok) return;
    setBlocked((current) =>
      next ? [...current, { uid }] : current.filter((item) => item.uid !== uid),
    );
  }

  function downloadCsv() {
    const lines = ["email,name,createdAt"];
    for (const person of subscribers ?? []) {
      lines.push(
        [person.email, person.name, person.createdAt]
          .map((value) => `"${String(value).replaceAll('"', '""')}"`)
          .join(","),
      );
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "megillah-subscribers.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <AdminNav current="/admin/comments" />
      <p className="eyebrow text-muted-foreground">
        <Link href="/admin">Megillah issues</Link>
      </p>
      <h1 className="mt-2 font-serif text-4xl">Comments and subscribers</h1>
      {error && <p className="mt-4 text-sm text-destructive">{error}</p>}

      <section className="mt-10">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-serif text-2xl">New-issue list</h2>
          <Button type="button" variant="outline" onClick={downloadCsv} disabled={!subscribers?.length}>
            Export CSV
          </Button>
        </div>
        <ul className="mt-4 divide-y divide-border text-sm">
          {(subscribers ?? []).map((person) => (
            <li key={person.email} className="py-2">
              {person.email}
              {person.name ? ` · ${person.name}` : ""}
            </li>
          ))}
          {subscribers?.length === 0 && <li className="py-2 text-muted-foreground">No subscribers yet.</li>}
        </ul>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-2xl">Recent comments</h2>
        <ul className="mt-4 divide-y divide-border">
          {(comments ?? []).map((comment) => {
            const isBlocked = blocked.some((item) => item.uid === comment.uid);
            return (
              <li key={comment.id} className="py-4 text-sm">
                <p className="font-serif text-xl">
                  {comment.username}{" "}
                  <Link href={`/megillah/${comment.issue ?? ""}`} className="text-base text-muted-foreground">
                    Issue {comment.issue}
                  </Link>
                </p>
                <p className="mt-1 whitespace-pre-wrap">{comment.text}</p>
                <div className="mt-2 flex gap-3">
                  <button type="button" className="text-destructive" onClick={() => void remove(comment.id)}>
                    Delete
                  </button>
                  {comment.uid && (
                    <button
                      type="button"
                      onClick={() => {
                        const uid = comment.uid;
                        if (uid) void block(uid, !isBlocked);
                      }}
                    >
                      {isBlocked ? "Unblock user" : "Block user"}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
          {comments?.length === 0 && <li className="py-4 text-muted-foreground">No comments yet.</li>}
        </ul>
      </section>
    </div>
  );
}
