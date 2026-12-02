import { useMemo, useState } from "react";
import { reportSafeCsv } from "../keyword-report";
import {
  type brandTagger,
  CLUSTERS,
  clusterOf,
  familyColor,
  INTENT_FAMILIES,
  languageTag,
  matchesTags,
  regionTag,
  SHEET_HEADER,
  sheetRow,
  type KeywordRow,
  type TagFilter,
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
  client,
  tag,
  spread,
}: {
  place: string;
  rows: KeywordRow[];
  knownBrands: string[];
  client: string;
  tag: ReturnType<typeof brandTagger>;
  spread: ReturnType<typeof placeSpread>;
}) {
  const [open, setOpen] = useState("");
  const [filter, setFilter] = useState<TagFilter>({
    brand: "",
    region: "",
    language: "",
  });
  const sorted = useMemo(
    () =>
      rows
        .map((row) => ({
          ...row,
          cluster: clusterOf(row.keyword),
          region: regionTag(row.keyword),
          language: languageTag(row.keyword),
        }))
        .sort((a, b) => b.volume - a.volume),
    [rows],
  );
  const tagged = useMemo(
    () => sorted.map((row) => ({ ...row, ...tag(row.keyword, row.brandName) })),
    [sorted, tag],
  );
  const regions = useMemo(
    () =>
      [...new Set(sorted.flatMap((row) => row.region.split(", ")))]
        .filter(Boolean)
        .sort(),
    [sorted],
  );
  const languages = useMemo(
    () => [...new Set(sorted.map((row) => row.language))].sort(),
    [sorted],
  );
  // A choice that this place or client name no longer offers is ignored.
  const active: TagFilter = {
    brand:
      !client.trim() && ["Client", "Competitor"].includes(filter.brand)
        ? ""
        : filter.brand,
    region: ["", "any", "none", ...regions].includes(filter.region)
      ? filter.region
      : "",
    language: ["", ...languages].includes(filter.language)
      ? filter.language
      : "",
  };
  const shown = tagged.filter((row) => matchesTags(row, active));
  // Worked out again only when the keywords or filters change, not on every cluster click.
  const clusterRegions = useMemo(
    () =>
      new Map(
        CLUSTERS.map((name) => {
          const keywords = shown
            .filter((row) => row.cluster === name)
            .map((row) => row.keyword);
          return [name, spreadText(spread(keywords).percents)];
        }),
      ),
    [tagged, spread, active.brand, active.region, active.language],
  );
  const filtering = Boolean(active.brand || active.region || active.language);
  const noBrand = tagged.filter((row) => !row.brands).length;
  const percent = (part: number, whole: number) =>
    whole ? Math.round((part / whole) * 100) + "%" : "0%";
  const pick = (key: keyof TagFilter, value: string) =>
    setFilter({ ...active, [key]: value });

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
          ? ` ${percent(noBrand, tagged.length)} of keywords name no brand.`
          : " No brand names are known yet, so brand tags are empty."}
      </p>
      <div className="key">
        {INTENT_FAMILIES.map((family, i) => (
          <span key={family.name}>
            <i style={{ background: `var(--i${i + 1})` }} />
            {family.name}
          </span>
        ))}
      </div>
      <div className="ctrls">
        <div className="field">
          <label htmlFor="tag-brand">Brand tag</label>
          <select
            id="tag-brand"
            value={active.brand}
            onChange={(e) => pick("brand", e.target.value)}
          >
            <option value="">All keywords</option>
            <option value="any">Names a brand</option>
            <option value="none">No brand (generic)</option>
            {client.trim() && <option value="Client">Client</option>}
            {client.trim() && <option value="Competitor">Competitor</option>}
          </select>
        </div>
        <div className="field">
          <label htmlFor="tag-region">Region tag</label>
          <select
            id="tag-region"
            value={active.region}
            onChange={(e) => pick("region", e.target.value)}
          >
            <option value="">All keywords</option>
            <option value="any">Names a place</option>
            <option value="none">No place named</option>
            {regions.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="tag-language">Language</label>
          <select
            id="tag-language"
            value={active.language}
            onChange={(e) => pick("language", e.target.value)}
          >
            <option value="">All languages</option>
            {languages.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <button type="button" className="btn" onClick={download}>
          Download all keywords (CSV)
        </button>
      </div>
      <p className="pdesc" aria-live="polite">
        {filtering
          ? `Showing ${shown.length.toLocaleString("en-IN")} of ${tagged.length.toLocaleString("en-IN")} keywords. Shares below are of these.`
          : `${tagged.length.toLocaleString("en-IN")} keywords.`}
      </p>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>Cluster</th>
              <th>Keywords</th>
              <th>Share</th>
              <th>Low competition</th>
              <th>Where it is searched (regions total 100%)</th>
            </tr>
          </thead>
          <tbody>
            {CLUSTERS.map((name) => {
              const list = shown.filter((row) => row.cluster === name);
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
                      <i
                        className="fam"
                        style={{ background: familyColor(name) }}
                      />
                      {name}
                    </button>
                  </td>
                  <td className="num">{list.length}</td>
                  <td className="num">{percent(list.length, shown.length)}</td>
                  <td className="num">{low}</td>
                  <td>{clusterRegions.get(name)}</td>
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
                <th>
                  <span className="badge" style={{ color: familyColor(open) }}>
                    {open}
                  </span>{" "}
                  top 50 keywords
                </th>
                <th>Searches</th>
                <th>Competition</th>
                <th>Tags</th>
                <th>Where it is searched (regions total 100%)</th>
              </tr>
            </thead>
            <tbody>
              {shown
                .filter((row) => row.cluster === open)
                .slice(0, 50)
                .map((row) => (
                  <tr key={row.keyword}>
                    <td>{row.keyword}</td>
                    <td className="num">
                      {row.volume.toLocaleString("en-IN")}
                    </td>
                    <td className="num">{row.competition ?? ""}</td>
                    <td>
                      {row.brands && (
                        <span className="chip brand">
                          {row.brands}
                          {row.side && ` · ${row.side}`}
                        </span>
                      )}
                      {row.region && (
                        <span className="chip place">{row.region}</span>
                      )}
                      {row.language !== "English" && (
                        <span className="chip">{row.language}</span>
                      )}
                    </td>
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
