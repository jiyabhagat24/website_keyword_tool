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
    /\b\d+(\.\d+)?\s?(l|ltr|litres?|liters?|ml|kg|g|gm|w|watts?|inch|cm)\b|\b(mini|small|large|big|size|digital|stainless steel|glass|basket|model|colou?r|accessories|spf\s?\d+)\b/,
  ],
  [
    "Where to buy",
    /\b(amazon|flipkart|nykaa|myntra|meesho|croma|vijay sales|reliance digital|near me|nearby|online|shops?|stores?|showroom|dealers?|buy|order)\b/,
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

export function clusterOf(keyword: string): string {
  const text = keyword.toLowerCase();
  return RULES.find(([, rule]) => rule.test(text))?.[0] ?? CORE;
}

const PLACES =
  /\b(india|andhra pradesh|arunachal pradesh|assam|bihar|chhattisgarh|goa|gujarat|haryana|himachal pradesh|jharkhand|karnataka|kerala|madhya pradesh|maharashtra|manipur|meghalaya|mizoram|nagaland|odisha|punjab|rajasthan|sikkim|tamil nadu|telangana|tripura|uttar pradesh|uttarakhand|west bengal|delhi ncr|delhi|chandigarh|puducherry|jammu|kashmir|ladakh|mumbai|pune|nagpur|bengaluru|bangalore|chennai|coimbatore|hyderabad|kolkata|ahmedabad|surat|jaipur|lucknow|kanpur|indore|bhopal|patna|kochi|ernakulam|thiruvananthapuram|noida|gurgaon|gurugram|dubai|usa|uk)\b/g;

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
  return /\b(kaise|kya|ke liye|wala|wali|sasta|kimat|keemat|daam|accha|acha)\b/i.test(
    keyword,
  )
    ? "Hindi (English letters)"
    : "English";
}
