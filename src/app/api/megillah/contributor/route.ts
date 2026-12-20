import { revalidatePath, revalidateTag } from "next/cache";
import { asErrorResponse, json, requireAdmin } from "~/lib/megillah-server";
import { firestoreGet, firestoreSet } from "~/lib/firestore-rest";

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
      maidenName?: string;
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
      revalidateTag("megillah-aliases");
      revalidateTag("megillah-contributors");
      revalidatePath("/megillah/contributors");
      revalidatePath("/megillah/contributors/[slug]", "page");
      revalidatePath("/admin/contributors");
      return json({ ok: true });
    }
    if (body.action === "maiden") {
      const slug = (body.slug ?? "").trim();
      const canonical = (body.canonical ?? "").trim();
      const maidenName = (body.maidenName ?? "").replace(/\s+/g, " ").trim();
      if (!slug || slug.includes("/") || maidenName.length > 80 || canonical.length > 80) {
        return json({ error: "That maiden name is not valid." }, 400);
      }
      const existing = await firestoreGet("contributors", slug, admin.token).catch(() => null);
      const current = existing?.data ?? {};
      await firestoreSet(
        "contributors",
        slug,
        {
          displayName: typeof current.displayName === "string" && current.displayName ? current.displayName : canonical,
          bio: typeof current.bio === "string" ? current.bio : "",
          photoPath: typeof current.photoPath === "string" ? current.photoPath : "",
          maidenName,
          updatedBy: admin.email ?? "",
          updatedAt: new Date().toISOString(),
        },
        admin.token,
      );
      if (maidenName.split(" ").length >= 2 && canonical) {
        const { contributorSlug } = await import("~/lib/megillah-contributors");
        await firestoreSet(
          "authorAliases",
          contributorSlug(maidenName),
          { alias: maidenName, canonical, updatedBy: admin.email ?? "", updatedAt: new Date().toISOString() },
          admin.token,
        );
      }
      revalidateTag("megillah-catalog");
      revalidateTag("megillah-aliases");
      revalidateTag("megillah-contributors");
      revalidatePath("/megillah/contributors");
      revalidatePath(`/megillah/contributors/${slug}`);
      revalidatePath("/admin/contributors");
      return json({ ok: true });
    }
    const slug = (body.slug ?? "").trim();
    if (!slug || slug.includes("/") || slug.length > 80) return json({ error: "That profile is not valid." }, 400);
    const displayName = (body.displayName ?? "").trim();
    const bio = (body.bio ?? "").trim();
    const photoPath = (body.photoPath ?? "").trim();
    const maidenName = (body.maidenName ?? "").replace(/\s+/g, " ").trim();
    if (displayName.length > 80 || bio.length > 600 || maidenName.length > 80) return json({ error: "That bio is too long." }, 400);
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
        maidenName,
        updatedBy: admin.email ?? "",
        updatedAt: new Date().toISOString(),
      },
      admin.token,
    );
    revalidateTag("megillah-catalog");
    revalidateTag("megillah-contributors");
    revalidatePath("/megillah/contributors");
    revalidatePath(`/megillah/contributors/${slug}`);
    revalidatePath("/admin/contributors");
    return json({ ok: true });
  } catch (error) {
    return asErrorResponse(error);
  }
}
