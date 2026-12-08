import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getAccount } from "../../../accounts";
import ManagePosts from "./ManagePosts";

/**
 * SHA-256 of each wedding's admin password. The hash reaches the browser, so
 * use a long random password that cannot be guessed offline.
 * A wedding without an entry here has no admin page.
 */
const passwordHashes: Record<string, string> = {
  "gabrielle-noah":
    "0313898f30df2a88cd4873e74327f12eab3b54ca2b4723ab11305e5cde80e5eb",
  "jasmine-byron":
    "68aca64989377806da9a4f0990d6591e9af1b7c76cd706ebd9e3f2b5cd99b124",
};

// Nothing links here; keep it out of search results too.
export const metadata: Metadata = {
  title: "Manage posts",
  robots: { index: false, follow: false },
};

export default function WeddingAdminPage({
  params,
}: {
  params: { slug: string };
}) {
  const account = getAccount(params.slug);
  const passwordHash = passwordHashes[params.slug];

  if (!account || !passwordHash) {
    notFound();
  }

  return (
    <ManagePosts
      slug={params.slug}
      couple={account.couple}
      passwordHash={passwordHash}
    />
  );
}
