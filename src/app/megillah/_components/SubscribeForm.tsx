"use client";

import { useState } from "react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";

export default function SubscribeForm() {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [website, setWebsite] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch("/api/megillah/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name, website }),
      });
      const body = (await response.json()) as { error?: string; already?: boolean };
      if (!response.ok) {
        setError(body.error ?? "We couldn’t save that signup.");
        return;
      }
      setMessage(
        body.already
          ? "You’re already on the list. We’ll write when a new issue is out."
          : "You’re signed up. We’ll email you when a new issue is published.",
      );
      setEmail("");
      setName("");
    } catch {
      setError("We couldn’t save that signup. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Get notified of new issues" className="mx-auto mt-16 max-w-xl border border-border bg-card px-6 py-8 text-center">
      <h2 className="font-serif text-3xl">Get notified of new issues</h2>
      <p className="mt-2 text-muted-foreground">A note when the next Megillah is published. No messages yet — this only saves your address.</p>
      <form onSubmit={(event) => void submit(event)} className="mt-6 grid gap-3 text-left font-sans">
        <label className="grid gap-1 text-sm">
          Email
          <Input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="h-11" autoComplete="email" />
        </label>
        <label className="grid gap-1 text-sm">
          Name <span className="text-muted-foreground">(optional)</span>
          <Input value={name} onChange={(event) => setName(event.target.value)} className="h-11" autoComplete="name" />
        </label>
        <label className="absolute left-[-9999px]" aria-hidden="true">
          Website
          <input tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
        </label>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {message && <p role="status" className="text-sm text-foreground">{message}</p>}
        <Button type="submit" className="h-11" disabled={busy}>
          {busy ? "Saving…" : "Notify me"}
        </Button>
      </form>
    </section>
  );
}
