/**
 * Print notification subscribers as CSV.
 * Works with the current open rules. After firestore.rules is deployed,
 * use the Export button on /admin/comments while signed in as an admin.
 */
const url =
  "https://firestore.googleapis.com/v1/projects/megillah-data/databases/(default)/documents:runQuery?key=AIzaSyAvY0JjNesF1guRKnBz5glTgnEJz6eS1Vc";

const response = await fetch(url, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    structuredQuery: {
      from: [{ collectionId: "megillahSubscribers" }],
      orderBy: [{ field: { fieldPath: "createdAt" }, direction: "DESCENDING" }],
    },
  }),
});
if (!response.ok) {
  console.error(await response.text());
  process.exit(1);
}
const rows = await response.json();
const csv = ["email,name,createdAt"];
for (const row of rows) {
  const fields = row.document?.fields ?? {};
  const email = fields.email?.stringValue ?? "";
  const name = fields.name?.stringValue ?? "";
  const created = fields.createdAt?.timestampValue ?? "";
  csv.push([email, name, created].map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","));
}
console.log(csv.join("\n"));
