export const REGIONS = [
  "North",
  "East",
  "West",
  "South",
  "Central",
  "North-East",
] as const;
export type Region = (typeof REGIONS)[number];

const BY_REGION: Record<Region, string[]> = {
  North: [
    "delhi ncr",
    "delhi",
    "haryana",
    "punjab",
    "himachal pradesh",
    "jammu & kashmir",
    "jammu and kashmir",
    "ladakh",
    "chandigarh",
    "uttarakhand",
    "uttar pradesh",
    "rajasthan",
    "lucknow",
    "jaipur",
  ],
  East: [
    "west bengal",
    "odisha",
    "orissa",
    "bihar",
    "jharkhand",
    "kmr",
    "andaman & nicobar islands",
    "andaman and nicobar islands",
  ],
  West: [
    "maharashtra",
    "gujarat",
    "goa",
    "dadra & nagar havelli",
    "dadra and nagar havelli",
    "daman & diu",
    "dadra & nagar havelli and daman & diu",
    "mmr",
    "pmr",
    "nagpur",
    "amr",
  ],
  South: [
    "karnataka",
    "tamil nadu",
    "kerala",
    "telangana",
    "andhra pradesh",
    "puducherry",
    "lakshadweep",
    "bengaluru",
    "cmr",
    "coimbatore",
    "hyderabad",
    "kochi",
    "ernakulam",
    "thiruvananthapuram",
  ],
  Central: ["madhya pradesh", "chhattisgarh", "indore"],
  "North-East": [
    "assam",
    "arunachal pradesh",
    "manipur",
    "meghalaya",
    "mizoram",
    "nagaland",
    "tripura",
    "sikkim",
  ],
};

const LOOKUP = new Map<string, Region>(
  (Object.entries(BY_REGION) as [Region, string[]][]).flatMap(([r, names]) =>
    names.map((n) => [n, r] as [string, Region]),
  ),
);

const clean = (name: string) =>
  name.toLowerCase().replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

/** Region of a place tab name, or null for India or an unknown name. */
export function regionOf(name: string): Region | null {
  return LOOKUP.get(clean(name)) ?? null;
}

export const SPREAD_HEADER = [
  "Places searched",
  "Places",
  ...REGIONS.map((region) => region + " %"),
];

/**
 * Where each keyword is searched, split across regions so the shares total 100.
 * It counts the places that have the keyword; volumes are never added.
 */
export function placeSpread(
  places: { name: string; keywords: Iterable<{ keyword: string }> }[],
) {
  const present = new Set<Region>();
  const seen = new Map<string, string[]>();
  for (const place of places) {
    const region = regionOf(place.name);
    // India and unknown tab names belong to no region.
    if (!region) continue;
    present.add(region);
    for (const { keyword } of place.keywords)
      seen.set(keyword, [...(seen.get(keyword) ?? []), place.name]);
  }
  // Several keywords together (a cluster) are split by all their keyword-and-place pairs.
  return (keyword: string | string[]) => {
    const names =
      typeof keyword === "string"
        ? (seen.get(keyword) ?? [])
        : keyword.flatMap((one) => seen.get(one) ?? []);
    const counts = new Map<Region, number>();
    for (const name of names) {
      const region = regionOf(name)!;
      counts.set(region, (counts.get(region) ?? 0) + 1);
    }
    const exact = REGIONS.map((region) =>
      names.length ? (100 * (counts.get(region) ?? 0)) / names.length : 0,
    );
    // Round down, then give the spare points to the largest remainders: the total stays 100.
    const rounded = exact.map(Math.floor);
    const spare = names.length ? 100 - rounded.reduce((a, b) => a + b, 0) : 0;
    exact
      .map((value, i) => [value - rounded[i], i])
      .sort((a, b) => b[0] - a[0])
      .slice(0, spare)
      .forEach(([, i]) => rounded[i]++);
    // "" means the sheet has no places in that region.
    const percents = REGIONS.map((region, i) =>
      present.has(region) ? rounded[i] : "",
    );
    return { names, percents };
  };
}

export function spreadCells(
  spread: ReturnType<typeof placeSpread>,
  keyword: string,
) {
  const { names, percents } = spread(keyword);
  return [names.length, names.join(", "), ...percents];
}

/** Short text such as "South 57%, West 40%", highest first. */
export function spreadText(percents: (number | "")[]) {
  return REGIONS.map((region, i) => [region, Number(percents[i])] as const)
    .filter(([, percent]) => percent > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([region, percent]) => `${region} ${percent}%`)
    .join(", ");
}
