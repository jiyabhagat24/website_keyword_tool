/**
 * One cluster per keyword (what the person wants), plus tags (what it mentions).
 * Order matters: the first match wins.
 */
const RULES = [
  [
    "Comparison",
    /\b(vs\.?|versus|compare|comparison|difference between|which is better|better than)(?=\s|$)/,
  ],
  [
    "Pricing and deal",
    /₹|\b(prices?|cost|rate|cheap(est)?|budget|affordable|deals?|offers?|discount|sale|emi|kimat|keemat|daam|sasta)\b|\b(under|below)\s+(rs\.?\s*)?\d/,
  ],
  [
    "Review and proof",
    /\b(reviews?|ratings?|feedback|complaints?|testimonials?)\b/,
  ],
  [
    "Ranking and recommendation",
    /\b(best|recommended|recommendation)\b|\btop\b(?!\s*load)|^good\b/,
  ],
  [
    "Doubt and objection",
    /^(is|are|does|do|can|will|should)\b|\b(disadvantages?|side effects?|harmful|safe|safety|worth it|worth buying|consumption|cancer|pros and cons)\b/,
  ],
  [
    "How to use and after purchase",
    /\b(how to|how do|recipes?|what to (cook|make)|cooking time|temperature|clean(ing)?|instructions?|user manual|kaise)\b/,
  ],
  [
    "Spec and variant",
    /\b\d+(\.\d+)?\s?(l|ltr|litres?|liters?|ml|kg|g|gm|w|watts?|inch|cm)\b|\b(mini|small|large|big|size|digital|stainless steel|glass|basket|model|colou?r|accessories|spf\s?\d+|shades?|colou?rs?|matte|waterproof|combo|set of \d+|kit|ingredients|contents|red|pink|brown|nude|maroon|black(?! (spots?|heads?)))\b/,
  ],
  [
    "Where to buy",
    /\b(amazon|flipkart|nykaa|myntra|meesho|croma|vijay sales|reliance digital|near me|nearby|online|shops?|stores?|showroom|dealers?|distributors?|stockists?|suppliers?|buy|order)\b/,
  ],
  [
    "Problem",
    /\b(too much|problems?|issues?|not (working|heating)|alternatives?|avoid|reduce|damaged?|acne|pimples?|dark spots?|pigmentation|dandruff|hair ?fall|oily skin|dry skin)\b/,
  ],
  [
    "Solution and use case",
    /\b(oil[- ]free|low[- ]oil|without|at home|remed(y|ies)|solutions?|healthy|glowing|glow)\b/,
  ],
] as const;

const CORE = "Core category (Generic)";

/** Display order, as numbered in the brief. */
export const CLUSTERS = [
  CORE,
  "Pricing and deal",
  "Ranking and recommendation",
  "Review and proof",
  "Comparison",
  "Problem",
  "Solution and use case",
  "Doubt and objection",
  "How to use and after purchase",
  "Spec and variant",
  "Where to buy",
];

// Devanagari has no \b word edges, so Hindi words are swapped for the English cue first.
const HINDI: [RegExp, string][] = [
  [/बनाम/g, " vs "],
  [/कीमत|क़ीमत|दाम|सस्ता|सस्ती/g, " price "],
  [/रिव्यू|समीक्षा/g, " review "],
  [/सबसे अच्छा|सबसे अच्छी|बेस्ट/g, " best "],
  [/नुकसान/g, " side effects "],
  [/कैसे/g, " how to "],
];

export function clusterOf(keyword: string): string {
  const text = HINDI.reduce(
    (value, [hindi, english]) => value.replace(hindi, english),
    keyword.toLowerCase(),
  ).trim();
  return RULES.find(([, rule]) => rule.test(text))?.[0] ?? CORE;
}

// shortcut: a fixed list, so an unlisted village or locality gets no tag. Add names as they show up.
const PLACES = new RegExp(
  "\\b(" +
    [
      // States and union territories
      "india|andhra pradesh|arunachal pradesh|assam|bihar|chhattisgarh|goa|gujarat|haryana|himachal pradesh|jharkhand|karnataka|kerala|madhya pradesh|maharashtra|manipur|meghalaya|mizoram|nagaland|odisha|orissa|punjab|rajasthan|sikkim|tamil nadu|telangana|tripura|uttar pradesh|uttarakhand|west bengal|delhi ncr|new delhi|delhi|chandigarh|puducherry|pondicherry|jammu|kashmir|ladakh",
      // Cities
      "mumbai|navi mumbai|thane|pune|nagpur|nashik|aurangabad|solapur|kolhapur|bengaluru|bangalore|mysore|mysuru|mangalore|hubli|belgaum|chennai|coimbatore|madurai|trichy|salem|tirupur|hyderabad|secunderabad|warangal|vizag|visakhapatnam|vijayawada|guntur|tirupati|nellore|kolkata|howrah|durgapur|siliguri|ahmedabad|surat|vadodara|baroda|rajkot|gandhinagar|vapi|ankleshwar|jaipur|jodhpur|udaipur|kota|ajmer|bikaner|lucknow|kanpur|agra|varanasi|prayagraj|allahabad|meerut|ghaziabad|noida|greater noida|bareilly|aligarh|moradabad|gorakhpur|indore|bhopal|gwalior|jabalpur|ujjain|patna|gaya|ranchi|jamshedpur|dhanbad|raipur|bhilai|bhubaneswar|cuttack|guwahati|shillong|imphal|aizawl|kohima|agartala|gangtok|dehradun|haridwar|roorkee|shimla|solan|baddi|amritsar|ludhiana|jalandhar|mohali|zirakpur|panchkula|gurgaon|gurugram|faridabad|sonipat|panipat|ambala|karnal|srinagar|kochi|cochin|ernakulam|thiruvananthapuram|trivandrum|kozhikode|calicut|thrissur|kollam|kannur|panaji|margao",
      // Localities that appear in search data
      "andheri|bandra|borivali|vashi|taloja|hinjewadi|hadapsar|kharadi|wakad|whitefield|koramangala|indiranagar|gachibowli|madhapur|kukatpally|salt lake|dwarka|rohini|saket",
      // Countries and world cities
      "dubai|abu dhabi|uae|saudi arabia|qatar|kuwait|oman|usa|united states|america|california|new york|texas|canada|toronto|uk|united kingdom|london|ireland|germany|france|italy|spain|netherlands|switzerland|australia|new zealand|singapore|malaysia|thailand|indonesia|philippines|vietnam|china|japan|korea|hong kong|nepal|bangladesh|sri lanka|pakistan|bhutan|nigeria|kenya|ghana|south africa|egypt|mexico|brazil|russia|turkey",
    ].join("|") +
    // "us" is the country only when it is not "about us", "contact us" and the like.
    "|(?<!(?:about|contact|call|email|join|follow|with|for) )us)\\b",
  "g",
);

export function regionTag(keyword: string): string {
  return [...new Set(keyword.toLowerCase().match(PLACES) ?? [])].join(", ");
}

const SCRIPTS: [string, RegExp][] = [
  ["Devanagari", /\p{Script=Devanagari}/u],
  ["Bengali", /\p{Script=Bengali}/u],
  ["Gurmukhi", /\p{Script=Gurmukhi}/u],
  ["Gujarati", /\p{Script=Gujarati}/u],
  ["Odia", /\p{Script=Oriya}/u],
  ["Tamil", /\p{Script=Tamil}/u],
  ["Telugu", /\p{Script=Telugu}/u],
  ["Kannada", /\p{Script=Kannada}/u],
  ["Malayalam", /\p{Script=Malayalam}/u],
];

export function languageTag(keyword: string): string {
  const script = SCRIPTS.find(([, rule]) => rule.test(keyword));
  if (script) return script[0] + " script";
  // shortcut: spots Hindi typed in English letters by a few common words only; use a language model if this matters.
  return /\b(kaise|kya|ke liye|wala|wali|sasta|sasti|kimat|keemat|daam|accha|acha|achha|sabse|konsa|kaun ?sa|ka|ki|ke|hai|nuksan|fayde|tarika)\b/i.test(
    keyword,
  )
    ? "Hindi (English letters)"
    : "English";
}

export interface KeywordRow {
  keyword: string;
  volume: number;
  competition: number | null;
  brandName: string;
}

const CLIENT_KEY = "tbm-client-brands";
export const loadClientBrands = () => {
  try {
    return localStorage.getItem(CLIENT_KEY) ?? "";
  } catch {
    return "";
  }
};
export const storeClientBrands = (value: string) => {
  try {
    localStorage.setItem(CLIENT_KEY, value);
  } catch {
    // Blocked storage: the name is kept only until the page reloads.
  }
};

const norm = (text: string) =>
  text
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();

/** Returns a tagger that lists every brand a keyword names, and whose side they are on. */
export function brandTagger(knownBrands: string[], clientText: string) {
  const client = new Map(
    clientText
      .split(",")
      .map((name) => [norm(name), name.trim()] as const)
      .filter(([key]) => key),
  );
  const known = new Map(
    knownBrands.filter(norm).map((name) => [norm(name), name.trim()]),
  );
  for (const [key, name] of client) known.set(key, name);
  return (keyword: string, brandName = "") => {
    const text = ` ${norm(keyword)} `;
    const found = [...known.keys()].filter((key) => text.includes(` ${key} `));
    // The report's own label also covers aliases that are not spelled in the keyword.
    if (norm(brandName) && !found.includes(norm(brandName)))
      found.push(norm(brandName));
    const keys = found.filter(
      (key) =>
        !found.some(
          (other) => other !== key && ` ${other} `.includes(` ${key} `),
        ),
    );
    const sides = new Set(
      keys.map((key) => (client.has(key) ? "Client" : "Competitor")),
    );
    return {
      brands: keys.map((key) => known.get(key) ?? brandName).join(", "),
      // With no client name entered, nobody can be called a competitor.
      side: client.size ? [...sides].sort().join(", ") : "",
    };
  };
}

export interface TagFilter {
  /** "", "any", "none", "Client" or "Competitor" */
  brand: string;
  /** "", "any", "none" or one place name from the Region tag */
  region: string;
  language: string;
}

export function matchesTags(
  tags: { brands: string; side: string; region: string; language: string },
  filter: TagFilter,
) {
  const brand =
    !filter.brand ||
    (filter.brand === "any" && tags.brands !== "") ||
    (filter.brand === "none" && tags.brands === "") ||
    tags.side.split(", ").includes(filter.brand);
  const region =
    !filter.region ||
    (filter.region === "any" && tags.region !== "") ||
    (filter.region === "none" && tags.region === "") ||
    tags.region.split(", ").includes(filter.region);
  return (
    brand && region && (!filter.language || tags.language === filter.language)
  );
}

export const SHEET_HEADER = [
  "Keyword",
  "Monthly searches",
  "Competition",
  "Cluster",
  "Brand tag",
  "Region tag",
  "Brand side",
  "Language",
];

export function sheetRow(row: KeywordRow, tag: ReturnType<typeof brandTagger>) {
  const { brands, side } = tag(row.keyword, row.brandName);
  return [
    row.keyword,
    row.volume,
    row.competition ?? "",
    clusterOf(row.keyword),
    brands,
    regionTag(row.keyword),
    side,
    languageTag(row.keyword),
  ];
}

/**
 * One row per distinct keyword across all places. Numbers come from India when it
 * has the keyword, otherwise from the place where it is searched most.
 */
export function clusterSheet(
  places: { name: string; keywords: Iterable<KeywordRow> }[],
  clientText: string,
  listedBrands: string[] = [],
  extra: { header: string[]; cells: (keyword: string) => unknown[] } = {
    header: [],
    cells: () => [],
  },
) {
  const best = new Map<string, { row: KeywordRow; place: string }>();
  const known = new Set(listedBrands);
  const ordered = [...places].sort(
    (a, b) => Number(b.name === "India") - Number(a.name === "India"),
  );
  for (const place of ordered)
    for (const row of place.keywords) {
      known.add(row.brandName);
      const seen = best.get(row.keyword);
      if (!seen || (seen.place !== "India" && row.volume > seen.row.volume))
        best.set(row.keyword, { row, place: place.name });
    }
  const tag = brandTagger([...known], clientText);
  return [
    [...SHEET_HEADER, "Numbers from", ...extra.header],
    ...[...best.values()]
      .sort((a, b) => b.row.volume - a.row.volume)
      .map(({ row, place }) => [
        ...sheetRow(row, tag),
        place,
        ...extra.cells(row.keyword),
      ]),
  ];
}
