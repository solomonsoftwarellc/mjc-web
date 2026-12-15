"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "firebaseConfig";
import { Button } from "~/components/ui/button";
import type { TopicDef } from "~/lib/megillah-catalog";

async function save(user: User, body: unknown) {
  const response = await fetch("/api/megillah/catalog", {
    method: "PUT",
    headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error("Could not save that topic.");
}

export default function TopicsEditor({ initial }: { initial: TopicDef[] }) {
  const [topics, setTopics] = useState(initial);
  const [user, setUser] = useState<User | null>(null);
  const [draft, setDraft] = useState({ slug: "", name: "", color: "#0d224f", description: "" });
  const [error, setError] = useState<string | null>(null);
  useEffect(() => onAuthStateChanged(auth, setUser), []);

  async function send(body: unknown, next: TopicDef[]) {
    if (!user) return;
    setError(null);
    setTopics(next);
    try {
      await save(user, body);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Save failed");
    }
  }

  return (
    <div>
      <h1 className="font-serif text-4xl">Topics</h1>
      <p className="mt-2 font-sans text-sm text-muted-foreground">Rename, recolor, merge, or retire a topic. Article pages pick up the change without a new deploy.</p>
      {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
      <ul className="mt-6 space-y-3">
        {topics.map((topic) => (
          <li key={topic.slug} className="megillah-card grid gap-2 p-4 sm:grid-cols-[8rem_1fr_6rem_auto]">
            <input aria-label={`${topic.name} name`} defaultValue={topic.name} id={`name-${topic.slug}`} className="h-10 rounded-md border px-2 font-sans text-sm" />
            <input aria-label={`${topic.name} description`} defaultValue={topic.description} id={`desc-${topic.slug}`} className="h-10 rounded-md border px-2 font-sans text-sm" />
            <input aria-label={`${topic.name} color`} defaultValue={topic.color} id={`color-${topic.slug}`} className="h-10 rounded-md border px-2 font-sans text-sm" />
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => {
                const name = (document.getElementById(`name-${topic.slug}`) as HTMLInputElement).value;
                const description = (document.getElementById(`desc-${topic.slug}`) as HTMLInputElement).value;
                const color = (document.getElementById(`color-${topic.slug}`) as HTMLInputElement).value;
                void send({ action: "save", slug: topic.slug, name, description, color }, topics.map((item) => item.slug === topic.slug ? { ...item, name, description, color } : item));
              }}>Save</Button>
              <Button variant="outline" onClick={() => {
                const into = window.prompt(`Merge ${topic.name} into which slug?`, "");
                if (!into) return;
                void send({ action: "merge", slug: topic.slug, into, name: topic.name }, topics.filter((item) => item.slug !== topic.slug));
              }}>Merge</Button>
              <Button variant="outline" onClick={() => void send({ action: "delete", slug: topic.slug, name: topic.name }, topics.filter((item) => item.slug !== topic.slug))}>Delete</Button>
            </div>
          </li>
        ))}
      </ul>
      <form className="mt-8 grid gap-2 sm:grid-cols-2" onSubmit={(event) => {
        event.preventDefault();
        if (!draft.slug || !draft.name) return;
        void send({ action: "save", ...draft }, [...topics, draft]);
        setDraft({ slug: "", name: "", color: "#0d224f", description: "" });
      }}>
        <h2 className="font-serif text-2xl sm:col-span-2">Add a topic</h2>
        <input value={draft.slug} onChange={(event) => setDraft({ ...draft, slug: event.target.value })} placeholder="slug" aria-label="Slug" className="h-10 rounded-md border px-2" />
        <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder="Name" aria-label="Name" className="h-10 rounded-md border px-2" />
        <input value={draft.color} onChange={(event) => setDraft({ ...draft, color: event.target.value })} placeholder="#0072b0" aria-label="Color" className="h-10 rounded-md border px-2" />
        <input value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} placeholder="Short description" aria-label="Description" className="h-10 rounded-md border px-2" />
        <Button type="submit">Add topic</Button>
      </form>
    </div>
  );
}
