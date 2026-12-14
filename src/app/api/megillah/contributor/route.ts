import { revalidatePath, revalidateTag } from "next/cache";
import { asErrorResponse, json, requireAdmin } from "~/lib/megillah-server";
import { firestoreSet } from "~/lib/firestore-rest";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin(request);
    const body = (await request.json()) as {
      slug?: string;
      displayName?: string;
      bio?: string;
      photoPath?: string;
      action?: string;
      alias?: string;
      canonical?: string;
    };
    if (body.action === "merge") {
      const alias = (body.alias ?? "").trim();
      const canonical = (body.canonical ?? "").trim();
      if (alias.length < 3 || canonical.length < 3 || alias.length > 80 || canonical.length > 80) {
        return json({ error: "Enter both bylines." }, 400);
      }
      const { contributorSlug } = await import("~/lib/megillah-contributors");
      await firestoreSet(
        "authorAliases",
        contributorSlug(alias),
        { alias, canonical, updatedBy: admin.email ?? "", updatedAt: new Date().toISOString() },
        admin.token,
      );
      revalidateTag("megillah-catalog");
      revalidatePath("/megillah/contributors");
      revalidatePath("/admin/contributors");
      return json({ ok: true });
    }
    const slug = (body.slug ?? "").trim();
    if (!slug || slug.includes("/") || slug.length > 80) return json({ error: "That profile is not valid." }, 400);
    const displayName = (body.displayName ?? "").trim();
    const bio = (body.bio ?? "").trim();
    const photoPath = (body.photoPath ?? "").trim();
    if (displayName.length > 80 || bio.length > 600) return json({ error: "That bio is too long." }, 400);
    if (photoPath && !photoPath.startsWith(`contributors/${slug}/`)) {
      return json({ error: "That photo path is not valid." }, 400);
    }
    await firestoreSet(
      "contributors",
      slug,
      {
        displayName,
        bio,
        photoPath,
        updatedBy: admin.email ?? "",
        updatedAt: new Date().toISOString(),
      },
      admin.token,
    );
    revalidateTag("megillah-catalog");
    revalidatePath(`/megillah/contributors/${slug}`);
    revalidatePath("/admin/contributors");
    return json({ ok: true });
  } catch (error) {
    return asErrorResponse(error);
  }
}
