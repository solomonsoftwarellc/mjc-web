/** Square box in the card's top-left corner with the issue number and month/year, in the bar color. */
export default function IssueCornerLabel({ issue, date }: { issue: number; date: Date | string | null | undefined }) {
  const parsed = date ? new Date(date) : null;
  const label =
    parsed && !Number.isNaN(parsed.getTime())
      ? parsed.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })
      : null;
  return (
    <div className="megillah-issue-corner">
      <span className="megillah-issue-corner-num">#{issue}</span>
      {label && (
        <>
          <span className="megillah-issue-corner-sep" aria-hidden="true">|</span>
          <span className="megillah-issue-corner-date">{label}</span>
        </>
      )}
    </div>
  );
}
