import { reportPlaceSummary, reportBuild } from "../keyword-report";
import { clusterSheet, loadClientBrands, type KeywordRow } from "./clusters";
import { placeSpread, regionOf, SPREAD_HEADER, spreadCells } from "./regions";

type Report = ReturnType<typeof reportBuild>;

const PLACE_SUMMARY_URL =
  import.meta.env.VITE_PLACE_SUMMARY_WEBHOOK_URL?.trim() ||
  "https://n8n.srv1799142.hstgr.cloud/webhook/keyword-place-summary";

/** Writes the "Place Summary" and "Clusters" tabs of the Sheet, through n8n. */
export async function savePlaceSummary(
  sheetId: string,
  report: Report,
): Promise<string> {
  const rows = (reportPlaceSummary(report) as unknown[][]).map((row, i) => [
    row[0],
    i === 0 ? "Region" : (regionOf(String(row[0])) ?? ""),
    ...row.slice(1),
  ]);
  const locations = report.locations.map((location) => ({
    name: location.name,
    keywords: [...location.keywords.values()] as KeywordRow[],
  }));
  const spread = placeSpread(locations);
  const clusters = clusterSheet(locations, loadClientBrands(), report.brands, {
    header: SPREAD_HEADER,
    cells: (keyword) => spreadCells(spread, keyword),
  });
  const places = await writeTab(sheetId, "Place Summary", rows);
  const keywords = await writeTab(sheetId, "Clusters", clusters);
  return `Saved ${places} places to "Place Summary" and ${keywords} keywords to "Clusters".`;
}

async function writeTab(sheetId: string, tab: string, rows: unknown[][]) {
  const response = await fetch(PLACE_SUMMARY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sheetUrl: sheetId, tab, rows }),
    signal: AbortSignal.timeout(180_000),
  });
  if (!response.ok)
    throw new Error(
      `The Sheet could not be updated (HTTP ${response.status}). Check that the Sheet is editable by the automation account.`,
    );
  const result: {
    ok?: boolean;
    tab?: string;
    rows?: number;
    message?: string;
  } = await response.json();
  if (!result.ok)
    throw new Error(result.message || "The Sheet could not be updated.");
  // An older workflow ignores the tab name, so check it wrote where we asked.
  if (result.tab !== tab)
    throw new Error(`The workflow did not write the "${tab}" tab.`);
  return result.rows ?? rows.length - 1;
}
