import { revalidatePath, revalidateTag } from "next/cache";
import { isCleanByline } from "~/lib/megillah-text";
import { contributorSlug, personKey } from "~/lib/megillah-contributors";
import { asErrorResponse, json, requireAdmin } from "~/lib/megillah-server";
import { firestoreCommit, firestoreGet, firestoreSet } from "~/lib/firestore-rest";
import { loadTopics } from "~/lib/megillah-data";
import { isSectionSlug } from "~/lib/megillah-sections";
import { articleFromFields, articleToFields, type LiveArticle } from "~/lib/megillah-live";

export const dynamic = "force-dynamic";

function refresh() {
  revalidateTag("megillah-catalog");
  revalidateTag("megillah-topics");
  revalidateTag("megillah-contributors");
  revalidatePath("/megillah");
  revalidatePath("/megillah/topics");
  revalidatePath("/megillah/sections");
  revalidatePath("/megillah/contributors");
  revalidatePath("/megillah/contributors/[slug]", "page");
  revalidatePath("/admin/articles");
}

function stamp(article: LiveArticle, email: string, patch: Partial<LiveArticle>): LiveArticle {
  const next = { ...article, ...patch, editedBy: email, editedAt: new Date().toISOString() };
  if (patch.authors != null) {
    next.contributor_slugs =
      patch.authors && isCleanByline(patch.authors) && personKey(patch.authors) ? contributorSlug(patch.authors) : "";
  }
  return next;
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin(request);
    const body = (await request.json()) as {
      id?: string;
      ids?: string[];
      patch?: Partial<LiveArticle>;
      addTopic?: string;
      removeTopic?: string;
      reviewed?: boolean;
    };
    const ids = (body.ids ?? (body.id ? [body.id] : [])).filter(Boolean);
    if (ids.length === 0) return json({ error: "Choose at least one article." }, 400);
    const allowed = new Set(loadTopics().map((topic) => topic.slug));
    const updates: LiveArticle[] = [];
    for (const id of ids) {
      const current = await firestoreGet("megillahArticles", id, admin.token);
      if (!current) continue;
      let article = articleFromFields(id, current.data);
      if (body.patch && ids.length === 1) {
        const patch = body.patch;
        if (patch.topics) {
          const topics = patch.topics.split(";").map((item) => item.trim()).filter((item) => allowed.has(item)).slice(0, 3);
          patch.topics = topics.join(";");
        }
        if (patch.section && !isSectionSlug(patch.section)) patch.section = article.section;
        article = stamp(article, admin.email ?? "", patch);
      }
      if (body.addTopic && allowed.has(body.addTopic)) {
        const topics = article.topics.split(";").filter(Boolean);
        if (!topics.includes(body.addTopic) && topics.length < 3) topics.push(body.addTopic);
        article = stamp(article, admin.email ?? "", { topics: topics.join(";") });
      }
      if (body.removeTopic) {
        const topics = article.topics.split(";").filter((item) => item && item !== body.removeTopic);
        article = stamp(article, admin.email ?? "", { topics: topics.join(";") || article.topics });
      }
      if (body.reviewed === true) article = stamp(article, admin.email ?? "", { reviewed: true, confidence: "high" });
      updates.push(article);
    }
    for (let i = 0; i < updates.length; i += 400) {
      await firestoreCommit(
        updates.slice(i, i + 400).map((article) => ({
          collectionId: "megillahArticles",
          id: article.article_id,
          data: articleToFields(article),
        })),
        admin.token,
      );
    }
    refresh();
    return json({ ok: true, updated: updates.length });
  } catch (error) {
    return asErrorResponse(error);
  }
}

export async function PUT(request: Request) {
  try {
    const admin = await requireAdmin(request);
    const body = (await request.json()) as {
      slug?: string;
      name?: string;
      color?: string;
      description?: string;
      action?: "save" | "delete" | "merge";
      into?: string;
    };
    const slug = (body.slug ?? "").trim();
    if (!slug || slug.includes("/")) return json({ error: "That topic slug is not valid." }, 400);
    if (body.action === "delete") {
      await firestoreSet("megillahTopics", slug, { deleted: true, name: body.name ?? slug }, admin.token);
    } else if (body.action === "merge" && body.into && body.into !== slug) {
      await firestoreSet(
        "megillahTopics",
        slug,
        { mergedInto: body.into, deleted: true, name: body.name ?? slug },
        admin.token,
      );
    } else {
      await firestoreSet(
        "megillahTopics",
        slug,
        {
          name: (body.name ?? slug).trim(),
          color: (body.color ?? "#0d224f").trim(),
          description: (body.description ?? "").trim(),
          deleted: false,
        },
        admin.token,
      );
    }
    refresh();
    return json({ ok: true });
  } catch (error) {
    return asErrorResponse(error);
  }
}
