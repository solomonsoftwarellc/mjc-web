import scans from "../../data/megillah-spread-scans.json";

const SPREAD_SCANS = new Set(scans.map(Number));

/**
 * Issues (85 and below) whose PDF pages are already two-page spreads: most page images are landscape.
 * The reader shows one PDF page at a time for these.
 */
export function isSpreadScan(issue: number): boolean {
  return issue <= 85 && SPREAD_SCANS.has(issue);
}
