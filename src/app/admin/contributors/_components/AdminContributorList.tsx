"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged, type User } from "firebase/auth";
import { deleteObject, ref, uploadBytes } from "firebase/storage";
import { auth, storage } from "firebaseConfig";
import { contributorPhotoPath, squareJpeg } from "~/app/megillah/_components/ContributorEditor";
import Initials from "~/app/megillah/_components/Initials";
import { storageMediaUrl } from "~/lib/megillah-public";

export type AdminPerson = { slug: string; name: string; count: number; photoPath: string; bio: string; maidenName: string };

export default function AdminContributorList({ people }: { people: AdminPerson[] }) {
  const [user, setUser] = useState<User | null>(null);
  const [rows, setRows] = useState(people);
  const [message, setMessage] = useState<string | null>(null);
  const [alias, setAlias] = useState(people[1]?.name ?? "");
  const [canonical, setCanonical] = useState(people[0]?.name ?? "");
  useEffect(() => onAuthStateChanged(auth, setUser), []);

  async function mergeBylines() {
    if (!user) return;
    setMessage(null);
    const response = await fetch("/api/megillah/contributor", {
      method: "POST",
      headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "merge", alias, canonical }),
    });
    setMessage(response.ok ? `${alias} now opens the ${canonical} profile.` : "Could not merge those bylines.");
  }

  async function save(person: AdminPerson, photoPath: string) {
    if (!user) return;
    const response = await fetch("/api/megillah/contributor", {
      method: "POST",
      headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" },
      body: JSON.stringify({ slug: person.slug, displayName: person.name, bio: person.bio, photoPath, maidenName: person.maidenName }),
    });
    if (!response.ok) throw new Error("Could not save that profile.");
  }

  async function saveMaiden(person: AdminPerson, maidenName: string) {
    if (!user) return;
    setMessage(null);
    const response = await fetch("/api/megillah/contributor", {
      method: "POST",
      headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "maiden", slug: person.slug, canonical: person.name, maidenName }),
    });
    if (!response.ok) {
      setMessage("Could not save that maiden name.");
      return;
    }
    setRows((current) => current.map((row) => (row.slug === person.slug ? { ...row, maidenName } : row)));
    setMessage(maidenName ? `${person.name} is recorded as née ${maidenName.split(" ").pop()}.` : `Cleared the maiden name for ${person.name}.`);
  }

  return (
    <div>
      <form
        className="mt-6 flex flex-col gap-3 rounded-md border border-border p-4 sm:flex-row sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          void mergeBylines();
        }}
      >
        <label className="font-sans text-sm">
          Bylines to merge
          <select value={alias} onChange={(event) => setAlias(event.target.value)} className="mt-1 block h-10 rounded-md border border-input px-2">
            {rows.map((person) => (
              <option key={person.slug} value={person.name}>{person.name}</option>
            ))}
          </select>
        </label>
        <label className="font-sans text-sm">
          Keep this profile
          <select value={canonical} onChange={(event) => setCanonical(event.target.value)} className="mt-1 block h-10 rounded-md border border-input px-2">
            {rows.map((person) => (
              <option key={`keep-${person.slug}`} value={person.name}>{person.name}</option>
            ))}
          </select>
        </label>
        <button type="submit" className="h-10 rounded-md bg-primary px-4 font-sans text-sm text-primary-foreground">Merge</button>
      </form>
    <ul className="mt-6 space-y-4">
      {message && <li className="font-sans text-sm text-destructive">{message}</li>}
      {rows.map((person) => (
        <li key={person.slug} className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center">
          {person.photoPath ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={storageMediaUrl(person.photoPath)} alt="" className="h-14 w-14 rounded-full object-cover" />
          ) : (
            <Initials name={person.name} className="h-14 w-14" />
          )}
          <div className="min-w-0 flex-1">
            <Link href={`/megillah/contributors/${person.slug}`} className="font-serif text-xl hover:text-brand">{person.name}</Link>
            <p className="font-sans text-sm text-muted-foreground">{person.count} articles</p>
            <form
              className="mt-2 flex flex-wrap items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                const input = event.currentTarget.elements.namedItem("maiden") as HTMLInputElement | null;
                void saveMaiden(person, input?.value ?? "");
              }}
            >
              <label className="font-sans text-xs text-muted-foreground">
                Maiden name
                <input name="maiden" defaultValue={person.maidenName} placeholder="Jane Cohen" className="ml-2 h-9 rounded-md border border-input px-2 font-sans text-sm text-foreground" />
              </label>
              <button type="submit" className="h-9 rounded-md border border-border px-3 font-sans text-xs">
                Add maiden name / merge byline
              </button>
            </form>
          </div>
          <label className="font-sans text-sm">
            Photo
            <input
              type="file"
              accept="image/*"
              className="mt-1 block"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file || !user) return;
                setMessage(null);
                void (async () => {
                  const blob = await squareJpeg(file);
                  const path = contributorPhotoPath(person.slug);
                  await uploadBytes(ref(storage, path), blob, { contentType: "image/jpeg" });
                  await save(person, path);
                  setRows((current) => current.map((row) => (row.slug === person.slug ? { ...row, photoPath: path } : row)));
                })().catch((reason: unknown) => setMessage(reason instanceof Error ? reason.message : "Upload failed"));
              }}
            />
          </label>
          {person.photoPath && (
            <button
              type="button"
              className="font-sans text-sm text-brand"
              onClick={() => {
                void (async () => {
                  await deleteObject(ref(storage, person.photoPath)).catch(() => undefined);
                  await save(person, "");
                  setRows((current) => current.map((row) => (row.slug === person.slug ? { ...row, photoPath: "" } : row)));
                })().catch((reason: unknown) => setMessage(reason instanceof Error ? reason.message : "Could not remove the photo."));
              }}
            >
              Remove
            </button>
          )}
        </li>
      ))}
    </ul>
    </div>
  );
}
