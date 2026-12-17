import type { Metadata } from "next";
import SiteShell from "~/components/SiteShell";
import { MegillahHeading } from "../_components/MegillahNav";
import SearchBox from "../_components/SearchBox";

export const metadata: Metadata = {
  title: "Search Megillah",
  description: "Find a contributor or an issue.",
};

type Search = { q?: string };

export default function SearchPage({ searchParams }: { searchParams: Search }) {
  return (
    <SiteShell archive>
      <MegillahHeading title="Search" lede="A name finds that person. An issue number opens that issue." />
      <SearchBox initialQuery={searchParams.q ?? ""} className="mt-6" />
    </SiteShell>
  );
}
