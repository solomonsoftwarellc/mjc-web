import { collection, doc, getDoc, getDocs, orderBy, query } from "firebase/firestore";
import { getDownloadURL, ref } from "firebase/storage";
import { db, storage } from "firebaseConfig";
import type { Megillah } from "types";
import { parseReleaseDate } from "~/lib/utils";

export type ResolvedMegillah = Megillah & {
  thumbnailUrl: string | null;
  pdfUrl: string | null;
};

async function resolveUrl(path: string | null | undefined) {
  if (!path) return null;
  try {
    return await getDownloadURL(ref(storage, path));
  } catch (error) {
    console.error(`Failed to resolve storage path "${path}":`, error);
    return null;
  }
}

function fromDoc(id: string, data: Record<string, unknown>): Megillah {
  return {
    ...(data as Omit<Megillah, "id" | "releaseDate">),
    id,
    releaseDate: parseReleaseDate(data.releaseDate),
  };
}

/** Issue numbers and dates only, without resolving cover or PDF URLs. */
export async function listMegillahMeta(): Promise<
  { issue: number; releaseDate: Date | null }[]
> {
  const snapshot = await getDocs(
    query(collection(db, "megillahs"), orderBy("issue", "desc")),
  );
  return snapshot.docs.map((item) => {
    const data = item.data();
    return {
      issue: Number(data.issue),
      releaseDate: parseReleaseDate(data.releaseDate),
    };
  });
}

export async function getMegillahs(): Promise<ResolvedMegillah[]> {
  const snapshot = await getDocs(
    query(collection(db, "megillahs"), orderBy("issue", "desc")),
  );
  const megillahs = snapshot.docs.map((item) => fromDoc(item.id, item.data()));
  return Promise.all(
    megillahs.map(async (megillah) => {
      const [thumbnailUrl, pdfUrl] = await Promise.all([
        resolveUrl(megillah.thumbnailPathOnFirebaseStorage),
        resolveUrl(megillah.pdfPathOnFirebaseStorage),
      ]);
      return { ...megillah, thumbnailUrl, pdfUrl };
    }),
  );
}

export async function getMegillah(issue: number): Promise<ResolvedMegillah | null> {
  const direct = await getDoc(doc(db, "megillahs", String(issue)));
  if (!direct.exists()) {
    return (await getMegillahs()).find((item) => item.issue === issue) ?? null;
  }
  const megillah = fromDoc(direct.id, direct.data());
  const [thumbnailUrl, pdfUrl] = await Promise.all([
    resolveUrl(megillah.thumbnailPathOnFirebaseStorage),
    resolveUrl(megillah.pdfPathOnFirebaseStorage),
  ]);
  return { ...megillah, thumbnailUrl, pdfUrl };
}

export async function getLikeCounts(): Promise<Map<number, number>> {
  const snapshot = await getDocs(collection(db, "megillahLikes"));
  const counts = new Map<number, number>();
  snapshot.forEach((item) => {
    const issue = Number(item.data().issue);
    if (!Number.isFinite(issue)) return;
    counts.set(issue, (counts.get(issue) ?? 0) + 1);
  });
  return counts;
}
