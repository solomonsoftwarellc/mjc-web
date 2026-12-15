import type { Metadata } from "next";
import { groupByDecade, loadArchive } from "~/lib/megillah-archive";
import { decadeSlug } from "~/lib/megillah-public";
import SiteShell from "~/components/SiteShell";
import DecadeBar from "../_components/DecadeBar";
import IssueCard from "../_components/IssueCard";
import { MegillahHeading } from "../_components/MegillahNav";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "All Megillah issues",
  description: "Every issue of Megillah, grouped by decade.",
};

export default async function AllIssuesPage() {
  const { issues } = await loadArchive();
  const { groups, labels } = groupByDecade(issues);

  return (
    <SiteShell archive>
      <MegillahHeading title="All issues" lede="Every issue, from the newest back through the archive." />
      {labels.length > 0 && (
        <div className="mt-10">
          <DecadeBar labels={labels} />
          {labels.map((label) => (
            <section
              key={label}
              id={`decade-${decadeSlug(label)}`}
              aria-label={label}
              className="scroll-mt-20 pt-12"
            >
              <h2 className="megillah-rule font-serif text-4xl">{label}</h2>
              <ul className="mt-6 space-y-4">
                {(groups.get(label) ?? []).map((issue, index) => (
                  <IssueCard key={issue.id} issue={issue} priority={index < 2 && label === labels[0]} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      {issues.length === 0 && <p className="mt-16 text-muted-foreground">No issues yet.</p>}
    </SiteShell>
  );
}
