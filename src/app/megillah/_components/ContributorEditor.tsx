"use client";

import { useState } from "react";
import { deleteObject, ref, uploadBytes } from "firebase/storage";
import { storage } from "firebaseConfig";
import { useMegillah } from "./MegillahProviders";
import Initials from "./Initials";
import { storageMediaUrl } from "~/lib/megillah-public";

export function contributorPhotoPath(slug: string) {
  return `contributors/${slug}/photo.jpg`;
}

export async function squareJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not crop that photo.");
  context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 512, 512);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
  if (!blob || blob.size > 1_500_000) throw new Error("That photo is still too large.");
  return blob;
}

export function Portrait({
  name,
  photoPath,
  className = "h-16 w-16 text-xl",
}: {
  name: string;
  photoPath?: string;
  className?: string;
}) {
  if (photoPath) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={storageMediaUrl(photoPath)} alt="" className={`${className} rounded-full object-cover`} />
    );
  }
  return <Initials name={name} className={`${className} rounded-full`} />;
}

export default function ContributorEditor({
  slug,
  name,
  initialBio = "",
  initialPhoto = "",
}: {
  slug: string;
  name: string;
  initialBio?: string;
  initialPhoto?: string;
}) {
  const { session, authFetch } = useMegillah();
  const [bio, setBio] = useState(initialBio);
  const [displayName, setDisplayName] = useState(name);
  const [photoPath, setPhotoPath] = useState(initialPhoto);
  const [message, setMessage] = useState<string | null>(null);
  if (!session?.isAdmin) return null;

  async function save(nextPath: string) {
    const response = await authFetch("/api/megillah/contributor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, displayName, bio, photoPath: nextPath }),
    });
    if (!response.ok) throw new Error("Could not save the profile.");
    setPhotoPath(nextPath);
    setMessage("Saved.");
  }

  return (
    <form
      className="megillah-card mt-6 space-y-3 p-4"
      onSubmit={(event) => {
        event.preventDefault();
        setMessage(null);
        void save(photoPath).catch((reason: unknown) => setMessage(reason instanceof Error ? reason.message : "Save failed"));
      }}
    >
      <p className="eyebrow text-brand">Edit profile</p>
      <label className="block font-sans text-sm">Display name
        <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} className="mt-1 h-10 w-full rounded-md border px-2" />
      </label>
      <label className="block font-sans text-sm">Short bio
        <textarea value={bio} onChange={(event) => setBio(event.target.value)} rows={3} maxLength={600} className="mt-1 w-full rounded-md border px-2 py-1" />
      </label>
      <label className="block font-sans text-sm">Photo
        <input
          type="file"
          accept="image/*"
          className="mt-1 block font-sans text-sm"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            setMessage(null);
            void (async () => {
              const blob = await squareJpeg(file);
              const path = contributorPhotoPath(slug);
              await uploadBytes(ref(storage, path), blob, { contentType: "image/jpeg" });
              await save(path);
            })().catch((reason: unknown) => setMessage(reason instanceof Error ? reason.message : "Upload failed"));
          }}
        />
      </label>
      {photoPath && (
        <button
          type="button"
          className="font-sans text-sm text-brand"
          onClick={() => {
            setMessage(null);
            void (async () => {
              await deleteObject(ref(storage, photoPath)).catch(() => undefined);
              await save("");
            })().catch((reason: unknown) => setMessage(reason instanceof Error ? reason.message : "Could not remove the photo."));
          }}
        >
          Remove photo
        </button>
      )}
      <button type="submit" className="inline-flex h-10 items-center rounded-md bg-primary px-4 font-sans text-sm text-primary-foreground">Save bio</button>
      {message && <p className="font-sans text-sm text-muted-foreground">{message}</p>}
    </form>
  );
}
