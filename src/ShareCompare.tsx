import { useMemo, useState, type PointerEvent } from "react";
import {
  clusterColor,
  clusterOf,
  CLUSTERS,
  storeClientBrands,
  type brandTagger,
} from "./clusters";
import { REGIONS, regionOf, type Region } from "./regions";

type Place = {
  name: string;
  keywords: { keyword: string; brandName: string }[];
};
type Measure = "generic" | "brands" | "client" | "intent";
type Series = { name: string; color: string; count: (f: Facts) => number };
interface Facts {
  brands: string[];
  client: boolean;
  competitor: boolean;
  cluster: string;
}
type BrandOption = { name: string; color: string; client: boolean };

const BRAND_MODES: [Measure, string][] = [
  ["generic", "Brand vs Generic"],
  ["brands", "Brand vs Brand"],
  ["client", "Your client vs Competitors"],
];
const MEASURES: [Measure, string][] = [
  ...BRAND_MODES,
  ["intent", "Keyword intent"],
];
// Orange belongs to the client only; rivals take the other colours in this fixed order.
const RIVAL_COLORS = [
  "var(--b1)",
  "var(--b2)",
  "var(--b3)",
  "var(--b4)",
  "var(--b5)",
];
const fmt = (n: number) => n.toLocaleString("en-IN");

/** Whole-number shares that always total 100 (largest remainder). */
export function shares(values: number[]) {
  const total = values.reduce((a, b) => a + b, 0);
  if (!total) return values.map(() => 0);
  const exact = values.map((v) => (v / total) * 100);
  const out = exact.map(Math.floor);
  exact
    .map((v, i) => [v - out[i], i])
    .sort((a, b) => b[0] - a[0])
    .slice(0, 100 - out.reduce((a, b) => a + b, 0))
    .forEach(([, i]) => out[i]++);
  return out;
}
const label = (value: number, pct: number) =>
  (value && !pct ? "<1" : pct) + "%";

function seriesFor(
  measure: Measure,
  brands: BrandOption[],
  all: BrandOption[] = [],
): Series[] {
  // Each keyword lands in exactly one slice, so the pie still totals 100%.
  const only = (f: Facts) =>
    f.brands.length === 1 && all.some((b) => b.name === f.brands[0]);
  if (measure === "generic")
    return [
      ...all.map((b) => ({
        name: b.name,
        color: b.color,
        count: (f: Facts) => (only(f) && f.brands[0] === b.name ? 1 : 0),
      })),
      {
        name: "Several or other brands",
        color: "var(--b-more)",
        count: (f) => (f.brands.length && !only(f) ? 1 : 0),
      },
      {
        name: "Generic",
        color: "var(--generic)",
        count: (f) => (f.brands.length ? 0 : 1),
      },
    ];
  if (measure === "client")
    return [
      {
        name: "Your client",
        color: "var(--client)",
        count: (f) => (f.client ? 1 : 0),
      },
      {
        name: "Competitors",
        color: "var(--b1)",
        count: (f) => (f.competitor ? 1 : 0),
      },
    ];
  if (measure === "intent")
    return CLUSTERS.map((name) => ({
      name,
      color: clusterColor(name),
      count: (f: Facts) => (f.cluster === name ? 1 : 0),
    }));
  return brands.map((b) => ({
    name: b.name,
    color: b.color,
    count: (f: Facts) => (f.brands.includes(b.name) ? 1 : 0),
  }));
}

function Donut({
  series,
  values,
  caption,
  small = false,
}: {
  series: Series[];
  values: number[];
  caption: string;
  small?: boolean;
}) {
  const total = values.reduce((a, b) => a + b, 0);
  const pct = shares(values);
  const [tip, setTip] = useState<{ i: number; x: number; y: number } | null>(
    null,
  );
  const show = (i: number) => (e: PointerEvent<SVGElement>) => {
    const box = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
    setTip({ i, x: e.clientX - box.left, y: e.clientY - box.top });
  };
  const hover = (i: number) => ({
    onPointerMove: show(i),
    onPointerDown: show(i),
    onPointerLeave: () => setTip(null),
  });
  let angle = -Math.PI / 2;
  const point = (r: number, a: number) =>
    `${(100 + r * Math.cos(a)).toFixed(2)} ${(100 + r * Math.sin(a)).toFixed(2)}`;
  const tipped = tip && values[tip.i] ? tip : null;
  return (
    <div className="donut-box">
      <svg
        className={"donut" + (small ? " small" : "")}
        viewBox="0 0 200 200"
        role="img"
        aria-label={`${caption}: ${series.map((s, i) => `${s.name} ${label(values[i], pct[i])}`).join(", ")}`}
      >
        {total === 0 && (
          <circle cx="100" cy="100" r="75.5" className="donut-empty" />
        )}
        {values.map((value, i) => {
          if (!value) return null;
          // A single full slice cannot be drawn as an arc.
          if (value === total)
            return (
              <circle
                key={i}
                cx="100"
                cy="100"
                r="75.5"
                fill="none"
                style={{ stroke: series[i].color, strokeWidth: 35 }}
                {...hover(i)}
              />
            );
          const end = angle + (value / total) * 2 * Math.PI;
          const big = end - angle > Math.PI ? 1 : 0;
          const d = `M${point(93, angle)}A93 93 0 ${big} 1 ${point(93, end)}L${point(58, end)}A58 58 0 ${big} 0 ${point(58, angle)}Z`;
          angle = end;
          return (
            <path
              key={i}
              className="slice"
              d={d}
              style={{ fill: series[i].color }}
              {...hover(i)}
            />
          );
        })}
        <text
          x="100"
          y={small ? 110 : 104}
          textAnchor="middle"
          className="donut-num"
        >
          {fmt(total)}
        </text>
        {!small && (
          <text x="100" y="124" textAnchor="middle" className="donut-cap">
            {caption}
          </text>
        )}
      </svg>
      {tipped && (
        <div
          className="donut-tip"
          style={{ left: tipped.x, top: tipped.y }}
          aria-hidden="true"
        >
          <i style={{ background: series[tipped.i].color }} />
          <b>{series[tipped.i].name}</b>
          <span>
            {label(values[tipped.i], pct[tipped.i])} · {fmt(values[tipped.i])}{" "}
            keywords
          </span>
        </div>
      )}
    </div>
  );
}

function Legend({ series, values }: { series: Series[]; values: number[] }) {
  const pct = shares(values);
  return (
    <div className="share-legend">
      {series.map((s, i) => (
        <div key={s.name}>
          <i style={{ background: s.color }} />
          <span>{s.name}</span>
          <span className="mono">{fmt(values[i])}</span>
          <b>{label(values[i], pct[i])}</b>
        </div>
      ))}
    </div>
  );
}

function Key({ series }: { series: Series[] }) {
  return (
    <div className="key">
      {series.map((s) => (
        <span key={s.name}>
          <i style={{ background: s.color }} />
          {s.name}
        </span>
      ))}
    </div>
  );
}

function Stack({ series, values }: { series: Series[]; values: number[] }) {
  const pct = shares(values);
  if (!values.some(Boolean))
    return <span className="stack-none">No keywords</span>;
  return (
    <div className="stack">
      {series.map((s, i) =>
        pct[i] ? (
          <i
            key={s.name}
            style={{ flex: pct[i], background: s.color }}
            title={`${s.name}: ${pct[i]}%`}
          >
            {pct[i] >= 12 ? pct[i] + "%" : ""}
          </i>
        ) : null,
      )}
    </div>
  );
}

export default function ShareCompare({
  places,
  tag,
  client,
  onClient,
  onOpen,
  current,
}: {
  places: Place[];
  tag: ReturnType<typeof brandTagger>;
  client: string;
  onClient: (value: string) => void;
  onOpen: (index: number) => void;
  current: number;
}) {
  // Facts for each distinct keyword, worked out once.
  const facts = useMemo(() => {
    const map = new Map<string, Facts>();
    for (const place of places)
      for (const row of place.keywords) {
        if (map.has(row.keyword)) continue;
        const { brands, side } = tag(row.keyword, row.brandName);
        map.set(row.keyword, {
          brands: brands ? brands.split(", ") : [],
          client: side.includes("Client"),
          competitor: side.includes("Competitor"),
          cluster: clusterOf(row.keyword),
        });
      }
    return map;
  }, [places, tag]);
  const brandList = useMemo<BrandOption[]>(() => {
    const counts = new Map<string, number>();
    for (const f of facts.values())
      for (const b of f.brands) counts.set(b, (counts.get(b) ?? 0) + 1);
    const isClient = (name: string) => tag(name).side === "Client";
    const ranked = [...counts]
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name);
    const rivals = ranked
      .filter((name) => !isClient(name))
      .slice(0, RIVAL_COLORS.length);
    return [
      ...ranked
        .filter(isClient)
        .map((name) => ({ name, color: "var(--client)", client: true })),
      ...rivals.map((name, i) => ({
        name,
        color: RIVAL_COLORS[i],
        client: false,
      })),
    ];
  }, [facts, tag]);
  const unavailable = (m: Measure) =>
    (m === "generic" && !brandList.length) ||
    (m === "brands" && brandList.length < 2) ||
    (m === "client" && !brandList.some((b) => b.client));
  const usable = (m: Measure, fallback: Measure) =>
    unavailable(m) ? fallback : m;

  const [brandMode, setBrandMode] = useState<Measure>("generic");
  const [placeMeasure, setPlaceMeasure] = useState<Measure>("generic");
  const [picked, setPicked] = useState<string[]>([]);
  const [view, setView] = useState<"region" | "place">("region");
  const national = places.findIndex((p) => p.name.toLowerCase() === "india");
  const regional = places.filter((_, i) => i !== national);
  const regionsPresent = REGIONS.filter((r) =>
    places.some((p) => regionOf(p.name) === r),
  );
  const [pickedRegions, setPickedRegions] = useState<Set<Region>>(
    () => new Set(regionsPresent),
  );
  const [ticked, setTicked] = useState<Set<string>>(
    () =>
      new Set(
        [...regional]
          .sort((a, b) => b.keywords.length - a.keywords.length)
          .slice(0, 4)
          .map((p) => p.name),
      ),
  );

  const chosen = brandList.filter((b) => picked.includes(b.name));
  const brandsShown = chosen.length >= 2 ? chosen : brandList.slice(0, 3);
  const tally = (series: Series[], keywords: Iterable<string>) => {
    const out = series.map(() => 0);
    for (const keyword of keywords) {
      const f = facts.get(keyword);
      if (f) series.forEach((s, i) => (out[i] += s.count(f)));
    }
    return out;
  };
  const union = (list: Place[]) =>
    new Set(list.flatMap((p) => p.keywords.map((k) => k.keyword)));

  const brandActive = usable(brandMode, "generic");
  const brandSeries = unavailable(brandActive)
    ? null
    : seriesFor(brandActive, brandsShown, brandList);
  const intentSeries = seriesFor("intent", []);
  const intentValues = tally(intentSeries, facts.keys());
  const placeActive = usable(placeMeasure, "intent");
  const placeSeries = seriesFor(placeActive, brandsShown, brandList);

  const rowTotal = regional.reduce((a, p) => a + p.keywords.length, 0);
  const placeShare = shares(regional.map((p) => p.keywords.length));
  const toggleSet = <T,>(set: Set<T>, value: T) => {
    const next = new Set(set);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    return next;
  };
  const pickBrand = (name: string, on: boolean) =>
    setPicked((old) => {
      const base = old.length >= 2 ? old : brandsShown.map((b) => b.name);
      return on
        ? [...new Set([...base, name])]
        : base.filter((n) => n !== name);
    });
  const brandChecks = (
    <fieldset className="checks">
      <legend>Brands to compare (pick 2 or more)</legend>
      {brandList.map((b) => {
        const on = brandsShown.includes(b);
        return (
          <label key={b.name} className="chk">
            <input
              type="checkbox"
              checked={on}
              disabled={on && brandsShown.length <= 2}
              onChange={(e) => pickBrand(b.name, e.target.checked)}
            />
            <i style={{ background: b.color }} />
            {b.name}
            {b.client && <span className="you">client</span>}
          </label>
        );
      })}
    </fieldset>
  );
  const measureSelect = (
    id: string,
    value: Measure,
    onChange: (m: Measure) => void,
    options: [Measure, string][],
  ) => (
    <select
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value as Measure)}
    >
      {options.map(([m, text]) => (
        <option key={m} value={m} disabled={unavailable(m)}>
          {text}
          {unavailable(m)
            ? m === "client"
              ? " (add your client's name)"
              : " (no brand names yet)"
            : ""}
        </option>
      ))}
    </select>
  );

  // Region vs Region pools every place in a region; Place vs Place uses the ticked places.
  const groups =
    view === "region"
      ? regionsPresent
          .filter((r) => pickedRegions.has(r))
          .map((r) => {
            const list = places.filter((p) => regionOf(p.name) === r);
            return {
              name: r,
              note: `${list.length} ${list.length === 1 ? "place" : "places"}`,
              keywords: union(list),
            };
          })
      : places
          .filter((p) => ticked.has(p.name))
          .map((p) => ({
            name: p.name,
            note: regionOf(p.name) ?? (p.name === "India" ? "National" : ""),
            keywords: new Set(p.keywords.map((k) => k.keyword)),
          }));

  return (
    <>
      <div className="two-cards">
        <div className="panel share">
          <div className="phead">
            <div>
              <h3>Brand share</h3>
              <p className="pdesc">
                Across all places. Counts keywords, never adds search volume.
                {brandActive === "brands" &&
                  " A keyword that names two brands counts for both."}
                {brandActive === "generic" &&
                  brandSeries &&
                  ` ${fmt([...facts.values()].filter((f) => f.brands.length).length)} keywords name a brand.`}
              </p>
            </div>
          </div>
          <div className="ctrls">
            <div className="field">
              <label htmlFor="share-mode">Compare</label>
              {measureSelect(
                "share-mode",
                brandActive,
                setBrandMode,
                BRAND_MODES,
              )}
            </div>
            <div className="field">
              <label htmlFor="client-brands">
                Your client&apos;s brand names (separate spellings with commas)
              </label>
              <input
                id="client-brands"
                value={client}
                placeholder="Philips, Philips India"
                onChange={(e) => {
                  onClient(e.target.value);
                  storeClientBrands(e.target.value);
                }}
              />
            </div>
          </div>
          {brandActive === "brands" && brandChecks}
          {brandSeries ? (
            <div className="donut-wrap">
              <Donut
                series={brandSeries}
                values={tally(brandSeries, facts.keys())}
                caption="keywords"
              />
              <Legend
                series={brandSeries}
                values={tally(brandSeries, facts.keys())}
              />
            </div>
          ) : (
            <p className="empty">
              No brand names are known yet. Add brand names when you build the
              report, or type your client&apos;s name above.
            </p>
          )}
        </div>

        <div className="panel share">
          <div className="phead">
            <div>
              <h3>Keyword intent</h3>
              <p className="pdesc">
                What people want when they search, across all places. Each
                keyword has one cluster.
              </p>
            </div>
          </div>
          <div className="donut-wrap">
            <Donut
              series={intentSeries}
              values={intentValues}
              caption="keywords"
            />
            <Legend series={intentSeries} values={intentValues} />
          </div>
        </div>
      </div>

      <div className="panel share">
        <div className="phead">
          <div>
            <h3>Compare places</h3>
            <p className="pdesc">
              One pie for each pick. Every pie totals 100%.
            </p>
          </div>
          <div className="ctrls">
            <div className="seg" role="tablist" aria-label="Compare by">
              <button
                type="button"
                role="tab"
                aria-selected={view === "region"}
                onClick={() => setView("region")}
              >
                Region vs Region
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === "place"}
                onClick={() => setView("place")}
              >
                Place vs Place
              </button>
            </div>
            <div className="field">
              <label htmlFor="place-measure">Show</label>
              {measureSelect(
                "place-measure",
                placeActive,
                setPlaceMeasure,
                MEASURES,
              )}
            </div>
          </div>
        </div>
        {placeActive === "brands" && brandActive !== "brands" && brandChecks}
        {view === "region" ? (
          <fieldset className="checks">
            <legend>Regions to compare</legend>
            {regionsPresent.map((r) => (
              <label key={r} className="chk">
                <input
                  type="checkbox"
                  checked={pickedRegions.has(r)}
                  onChange={() => setPickedRegions((old) => toggleSet(old, r))}
                />
                {r}
              </label>
            ))}
          </fieldset>
        ) : (
          <fieldset className="checks">
            <legend>Places to compare (or tick them in the table below)</legend>
            {places.map((p) => (
              <label key={p.name} className="chk">
                <input
                  type="checkbox"
                  checked={ticked.has(p.name)}
                  onChange={() => setTicked((old) => toggleSet(old, p.name))}
                />
                {p.name}
              </label>
            ))}
          </fieldset>
        )}
        <Key series={placeSeries} />
        {groups.length ? (
          <div className="pies">
            {groups.map((g) => {
              const values = tally(placeSeries, g.keywords);
              const pct = shares(values);
              // Your client is the side to read; otherwise the leader.
              const top =
                placeActive === "client" ? 0 : pct.indexOf(Math.max(...pct));
              const total = values.reduce((a, b) => a + b, 0);
              // Generic is the last slice; everything else names a brand.
              const named = total - values[values.length - 1];
              return (
                <figure key={g.name}>
                  <Donut
                    series={placeSeries}
                    values={values}
                    caption={g.name}
                    small
                  />
                  <figcaption>
                    <b>{g.name}</b>
                    <span>{g.note}</span>
                    {values.some(Boolean) && (
                      <span>
                        {placeActive === "generic"
                          ? `Names a brand ${label(named, shares([named, total - named])[0])}`
                          : `${placeSeries[top].name} ${label(values[top], pct[top])}`}
                      </span>
                    )}
                  </figcaption>
                </figure>
              );
            })}
          </div>
        ) : (
          <p className="empty">
            Tick {view === "region" ? "a region" : "places"} to compare.
          </p>
        )}
      </div>

      <div className="panel">
        <div className="phead">
          <div>
            <h3>Every place in the report</h3>
            <p className="pdesc">
              Share of report counts each place&apos;s keyword rows; the column
              totals 100% without India. Tick a place to add it to Place vs
              Place.
            </p>
          </div>
          <div className="quick" role="group" aria-label="Tick places">
            <button
              type="button"
              className="btn"
              onClick={() => {
                setTicked(new Set(regional.map((p) => p.name)));
                setView("place");
              }}
            >
              All
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setTicked(new Set())}
            >
              Clear
            </button>
            {regionsPresent.map((r) => (
              <button
                key={r}
                type="button"
                className="btn"
                onClick={() => {
                  setTicked(
                    new Set(
                      places
                        .filter((p) => regionOf(p.name) === r)
                        .map((p) => p.name),
                    ),
                  );
                  setView("place");
                }}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Compare</th>
                <th>Place</th>
                <th>Region</th>
                <th className="num">Keywords</th>
                <th>Share of report</th>
                <th className="split-col">
                  {MEASURES.find(([m]) => m === placeActive)?.[1]}
                </th>
                <th />
              </tr>
            </thead>
            <tbody>
              {places.map((p, i) => {
                const r = regional.indexOf(p);
                return (
                  <tr key={p.name} className={i === current ? "cur" : ""}>
                    <td>
                      <input
                        type="checkbox"
                        checked={ticked.has(p.name)}
                        aria-label={"Compare " + p.name}
                        onChange={() => {
                          setTicked((old) => toggleSet(old, p.name));
                          setView("place");
                        }}
                      />
                    </td>
                    <td>{p.name}</td>
                    <td className="muted">
                      {i === national
                        ? "National"
                        : (regionOf(p.name) ?? "Other")}
                    </td>
                    <td className="num">{fmt(p.keywords.length)}</td>
                    <td>
                      {r < 0 ? (
                        <span className="muted">All of India</span>
                      ) : (
                        <span
                          className="meter"
                          title={`${placeShare[r]}% of ${fmt(rowTotal)} keyword rows`}
                        >
                          <span>
                            <i
                              style={{
                                width:
                                  (100 * placeShare[r]) /
                                    Math.max(1, ...placeShare) +
                                  "%",
                              }}
                            />
                          </span>
                          <b>{label(p.keywords.length, placeShare[r])}</b>
                        </span>
                      )}
                    </td>
                    <td className="split-col">
                      <Stack
                        series={placeSeries}
                        values={tally(
                          placeSeries,
                          p.keywords.map((k) => k.keyword),
                        )}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="toggle"
                        onClick={() => onOpen(i)}
                      >
                        {i === current ? "Open now" : "Open"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
