import { useMemo, useState } from "react";
import { reportSafeCsv } from "../keyword-report";
import {
  brandTagger,
  CLUSTERS,
  clusterOf,
  loadClientBrands,
  SHEET_HEADER,
  sheetRow,
  storeClientBrands,
  type KeywordRow,
} from "./clusters";
import {
  SPREAD_HEADER,
  spreadCells,
  spreadText,
  type placeSpread,
} from "./regions";

export default function ClusterPanel({
  place,
  rows,
  knownBrands,
  spread,
}: {
  place: string;
  rows: KeywordRow[];
  knownBrands: string[];
  spread: ReturnType<typeof placeSpread>;
}) {
  const [client, setClient] = useState(loadClientBrands);
  const tag = useMemo(
    () => brandTagger(knownBrands, client),
    [knownBrands, client],
  );
  const [open, setOpen] = useState("");
  const sorted = useMemo(
    () =>
      rows
        .map((row) => ({ ...row, cluster: clusterOf(row.keyword) }))
        .sort((a, b) => b.volume - a.volume),
    [rows],
  );
  const noBrand = sorted.filter(
    (row) => !tag(row.keyword, row.brandName).brands,
  ).length;
  const percent = (part: number) =>
    sorted.length ? Math.round((part / sorted.length) * 100) + "%" : "0%";

  function download() {
    const csv = reportSafeCsv([
      [...SHEET_HEADER, ...SPREAD_HEADER],
      ...sorted.map((row) => [
        ...sheetRow(row, tag),
        ...spreadCells(spread, row.keyword),
      ]),
    ]);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["﻿", csv], { type: "text/csv" }));
    link.download = `keyword-clusters-${place.toLowerCase().replace(/\W+/g, "-")}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <div className="panel wide">
      <div className="phead">
        <h3>What people want</h3>
        <span className="meta">one cluster per keyword, {place}</span>
      </div>
      <p className="pdesc">
        Each keyword sits in one cluster, by what the person wanted when they
        typed it. Click a cluster to see its keywords. "Low competition" counts
        keywords with competition under 50, where few have shown up yet.
        {knownBrands.length || client.trim()
          ? ` ${percent(noBrand)} of keywords name no brand.`
          : " No brand names are known yet, so brand tags are empty."}
      </p>
      <div className="field">
        <label htmlFor="client-brands">
          Your client&apos;s brand names (separate spellings with commas)
        </label>
        <input
          id="client-brands"
          value={client}
          placeholder="Philips, Philips India"
          onChange={(e) => {
            setClient(e.target.value);
            storeClientBrands(e.target.value);
          }}
        />
      </div>
      <button type="button" className="btn" onClick={download}>
        Download cluster sheet (CSV)
      </button>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>Cluster</th>
              <th>Keywords</th>
              <th>Share</th>
              <th>Low competition</th>
            </tr>
          </thead>
          <tbody>
            {CLUSTERS.map((name) => {
              const list = sorted.filter((row) => row.cluster === name);
              const low = list.filter(
                (row) => row.competition !== null && row.competition < 50,
              ).length;
              return (
                <tr key={name}>
                  <td>
                    <button
                      type="button"
                      className="toggle"
                      aria-expanded={open === name}
                      onClick={() => setOpen(open === name ? "" : name)}
                    >
                      {name}
                    </button>
                  </td>
                  <td className="num">{list.length}</td>
                  <td className="num">{percent(list.length)}</td>
                  <td className="num">{low}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {open && (
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>{open}: top 50 keywords</th>
                <th>Searches</th>
                <th>Competition</th>
                <th>Brand</th>
                <th>Searched in (share of each region's places)</th>
              </tr>
            </thead>
            <tbody>
              {sorted
                .filter((row) => row.cluster === open)
                .slice(0, 50)
                .map((row) => (
                  <tr key={row.keyword}>
                    <td>{row.keyword}</td>
                    <td className="num">
                      {row.volume.toLocaleString("en-IN")}
                    </td>
                    <td className="num">{row.competition ?? ""}</td>
                    <td>{tag(row.keyword, row.brandName).brands}</td>
                    <td>{spreadText(spread(row.keyword).percents)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
