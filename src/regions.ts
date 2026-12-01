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
 * Where each keyword is searched. A region's percentage is the share of that
 * region's places in the sheet that have the keyword. Volumes are never added.
 */
export function placeSpread(
  places: { name: string; keywords: Iterable<{ keyword: string }> }[],
) {
  const total = new Map<Region, number>();
  const seen = new Map<string, string[]>();
  for (const place of places) {
    const region = regionOf(place.name);
    // India and unknown tab names belong to no region.
    if (!region) continue;
    total.set(region, (total.get(region) ?? 0) + 1);
    for (const { keyword } of place.keywords)
      seen.set(keyword, [...(seen.get(keyword) ?? []), place.name]);
  }
  return (keyword: string) => {
    const names = seen.get(keyword) ?? [];
    const percents = REGIONS.map((region) => {
      const all = total.get(region);
      if (!all) return "";
      const hit = names.filter((name) => regionOf(name) === region).length;
      return Math.round((hit / all) * 100);
    });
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
