import AdminNav from "../_components/AdminNav";
import TopicsEditor from "./_components/TopicsEditor";
import { loadLiveTopics } from "~/lib/megillah-live";

export const dynamic = "force-dynamic";

export default async function AdminTopicsPage() {
  const topics = await loadLiveTopics();
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <AdminNav current="/admin/topics" />
      <TopicsEditor initial={topics} />
    </div>
  );
}
