import { blurbFor, loadSearchArticles, loadBundledBlurbs } from "~/lib/megillah-data";
import { selectThrowbacks } from "~/lib/megillah-text";
import { getMegillahs } from "~/lib/megillahs";

export const dynamic = "force-dynamic";

export async function GET() {
  const [issues, articles] = await Promise.all([getMegillahs(), Promise.resolve(loadSearchArticles())]);
  const blurbs = new Map(loadBundledBlurbs().map((item) => [item.issue, item.blurb]));
  const result = selectThrowbacks(
    issues.map((issue) => ({
      issue: issue.issue,
      releaseDate:
        issue.releaseDate instanceof Date
          ? issue.releaseDate.toISOString()
          : (issue.releaseDate ?? null),
      blurb: blurbFor(issue.issue, blurbs),
    })),
    articles,
  );
  return Response.json(result);
}
