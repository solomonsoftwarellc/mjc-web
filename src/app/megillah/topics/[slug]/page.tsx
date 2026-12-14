import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatIssueDate, issueYear } from "~/lib/megillah-public";
import { loadLiveCatalog, loadLiveTopics } from "~/lib/megillah-live";
import SiteShell from "~/components/SiteShell";
import { MegillahHeading } from "../../_components/MegillahNav";
import TopicBrowser from "../_components/TopicBrowser";

export const revalidate = 60;

type Params = { slug: string };

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const topic = (await loadLiveTopics()).find((item) => item.slug === params.slug);
  return { title: topic ? topic.name : "Topic" };
}

export default async function TopicPage({ params }: { params: Params }) {
  const topics = await loadLiveTopics();
  const topic = topics.find((item) => item.slug === params.slug);
  if (!topic) notFound();
  const names = Object.fromEntries(topics.map((item) => [item.slug, item.name]));
  const articles = (await loadLiveCatalog())
    .filter((article) => article.topics.split(";").includes(topic.slug))
    .map((article) => ({
      id: article.article_id,
      title: article.title,
      issue: article.issue,
      dateLabel: formatIssueDate(article.date),
      year: issueYear(article.date),
      page: article.page_start,
      snippet: article.summary,
      author: article.authors,
      slug: article.contributor_slugs,
      topics: article.topics.split(";").filter(Boolean),
    }));
  return (
    <SiteShell archive>
      <MegillahHeading title={topic.name} lede={topic.description} />
      <p className="mt-4 font-sans text-sm text-muted-foreground">{articles.length} articles, including lower-confidence matches an admin can correct.</p>
      <TopicBrowser topic={topic.slug} articles={articles} topicNames={names} />
    </SiteShell>
  );
}
