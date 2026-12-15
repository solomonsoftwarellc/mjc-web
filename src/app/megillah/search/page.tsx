import type { Metadata } from "next";
import SiteShell from "~/components/SiteShell";
import { MegillahHeading } from "../_components/MegillahNav";
import SearchBox from "../_components/SearchBox";

export const metadata: Metadata = {
  title: "Search Megillah",
  description: "Search people, article titles, sections, and issue numbers.",
};

type Search = { q?: string };

export default function SearchPage({ searchParams }: { searchParams: Search }) {
  return (
    <SiteShell archive>
      <MegillahHeading title="Search" lede="A full name finds that person. A last name lists each person on their own." />
      <SearchBox initialQuery={searchParams.q ?? ""} className="mt-6" />
    </SiteShell>
  );
}
