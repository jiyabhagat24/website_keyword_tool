import { useMemo, useState } from "react";
import { reportSafeCsv } from "../keyword-report";
import { CLUSTERS, clusterOf, languageTag, regionTag } from "./clusters";

interface Row {
  keyword: string;
  volume: number;
  competition: number | null;
  brand: string;
  brandName: string;
}

const brandSide = (row: Row) =>
  row.brand === "Competitor brand"
    ? "Competitor"
    : row.brand === "Branded"
      ? "Client / tracked"
      : "";

export default function ClusterPanel({
  place,
  rows,
  hasBrands,
}: {
  place: string;
  rows: Row[];
  hasBrands: boolean;
}) {
  const [open, setOpen] = useState("");
  const sorted = useMemo(
    () =>
      rows
        .map((row) => ({ ...row, cluster: clusterOf(row.keyword) }))
        .sort((a, b) => b.volume - a.volume),
    [rows],
  );
  const noBrand = sorted.filter((row) => !row.brandName).length;
  const percent = (part: number) =>
    sorted.length ? Math.round((part / sorted.length) * 100) + "%" : "0%";

  function download() {
    const csv = reportSafeCsv([
      [
        "Keyword",
        "Monthly searches",
        "Competition",
        "Cluster",
        "Brand tag",
        "Brand side",
        "Region tag",
        "Language",
      ],
      ...sorted.map((row) => [
        row.keyword,
        row.volume,
        row.competition ?? "",
        row.cluster,
        row.brandName,
        brandSide(row),
        regionTag(row.keyword),
        languageTag(row.keyword),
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
        {hasBrands
          ? ` ${percent(noBrand)} of keywords name no brand.`
          : " No brand list is set, so brand tags are empty."}
      </p>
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
                <th>Region</th>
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
                    <td>{row.brandName}</td>
                    <td>{regionTag(row.keyword)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
