import AdminNav from "../_components/AdminNav";
import ArticlesTable from "./_components/ArticlesTable";
import { loadLiveCatalog, loadLiveTopics } from "~/lib/megillah-live";

export const dynamic = "force-dynamic";

export default async function AdminArticlesPage() {
  const [articles, topics] = await Promise.all([loadLiveCatalog(), loadLiveTopics()]);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <AdminNav current="/admin/articles" />
      <ArticlesTable initialArticles={articles} topics={topics} />
    </div>
  );
}
