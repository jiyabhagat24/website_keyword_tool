// Run: node tests/clusters.check.mjs  (examples taken from the clustering brief)
import assert from "node:assert/strict";
import {
  brandTagger,
  clusterOf,
  clusterSheet,
  languageTag,
  matchesTags,
  regionTag,
} from "../src/clusters.ts";
import { reportBuild } from "../keyword-report.js";
import { LOCATIONS } from "../src/config.ts";
import { placeSpread, spreadText } from "../src/regions.ts";

const cases = {
  "Core category (Generic)": ["air fryer", "airfryer", "air fryer machine"],
  "Pricing and deal": [
    "air fryer price",
    "air fryer under 2000",
    "cheapest air fryer",
    "best air fryer under 3000",
    "philips air fryer price in india",
  ],
  "Ranking and recommendation": [
    "best air fryer in india",
    "top 10 air fryer",
    "best air fryer brand",
  ],
  "Review and proof": ["pigeon air fryer review", "kent air fryer review"],
  Comparison: [
    "air fryer vs microwave",
    "air fryer vs otg",
    "philips vs kent air fryer",
  ],
  Problem: ["too much oil in fried food", "healthy alternative to deep frying"],
  "Solution and use case": ["oil free cooking", "low oil snacks at home"],
  "Doubt and objection": [
    "air fryer disadvantages",
    "is air fryer healthy",
    "air fryer electricity consumption",
  ],
  "How to use and after purchase": [
    "how to use an air fryer",
    "air fryer recipes",
    "what to cook in air fryer",
  ],
  "Spec and variant": [
    "6l air fryer",
    "stainless steel air fryer basket",
    "mini air fryer",
  ],
  "Where to buy": [
    "air fryer amazon",
    "air fryer near me",
    "vijay sales air fryer",
  ],
};
for (const [cluster, keywords] of Object.entries(cases))
  for (const keyword of keywords)
    assert.equal(clusterOf(keyword), cluster, keyword);
assert.equal(regionTag("philips air fryer price in india"), "India");
assert.equal(regionTag("air fryer"), "");
assert.equal(languageTag("एयर फ्रायर"), "Devanagari script");
assert.equal(
  languageTag("air fryer kaise use kare"),
  "Hindi (English letters)",
);
assert.equal(languageTag("air fryer"), "English");
const tag = brandTagger(["Philips", "Kent", "Dot & Key"], "Philips");
assert.deepEqual(tag("philips vs kent air fryer"), {
  brands: "Philips, Kent",
  side: "Client, Competitor",
});
assert.deepEqual(tag("dot and key serum"), {
  brands: "Dot & Key",
  side: "Competitor",
});
assert.deepEqual(tag("air fryer"), { brands: "", side: "" });
assert.equal(brandTagger(["Kent"], "")("kent air fryer").side, "");
const row = (volume) => ({
  keyword: "air fryer",
  volume,
  competition: 1,
  brandName: "",
});
const sheet = clusterSheet(
  [
    { name: "Bihar", keywords: [row(900)] },
    { name: "India", keywords: [row(500)] },
  ],
  "",
);
assert.equal(sheet.length, 2);
assert.deepEqual([sheet[1][1], sheet[1][8]], [500, "India"]);
const at = (name, ...words) => ({
  name,
  keywords: words.map((keyword) => ({ keyword })),
});
const spread = placeSpread([
  at("India", "serum"),
  at("Kerala", "serum"),
  at("Karnataka"),
  at("Punjab", "serum"),
]);
assert.deepEqual(spread("serum").names, ["Kerala", "Punjab"]);
// North, East, West, South, Central, North-East; "" means no such places in the sheet.
assert.deepEqual(spread("serum").percents, [50, "", "", 50, "", ""]);
assert.equal(spreadText(spread("serum").percents), "North 50%, South 50%");
const thirds = placeSpread([
  at("Kerala", "oil"),
  at("Punjab", "oil"),
  at("Goa", "oil"),
])("oil").percents;
assert.equal(
  thirds.reduce((sum, value) => sum + Number(value), 0),
  100,
);
for (const [keyword, cluster] of [
  ["एयर फ्रायर की कीमत", "Pricing and deal"],
  ["एयर फ्रायर कैसे चलाएं", "How to use and after purchase"],
  ["wakefit vs sleepyhead mattress price", "Comparison"],
])
  assert.equal(clusterOf(keyword), cluster, keyword);
assert.equal(languageTag("air fryer ke fayde"), "Hindi (English letters)");
// Only the master template's place tabs are tagged, under the tab's name.
for (const place of LOCATIONS)
  assert.equal(regionTag(`salon in ${place.toLowerCase()}`), place, place);
for (const [keyword, tag] of [
  ["dermatologist in bangalore", "Bengaluru"],
  ["navi mumbai pharma", "MMR"],
  ["pharma companies in delhi ncr", "Delhi NCR"],
  ["goa to pune", "Goa, PMR"],
  ["pharma company in taloja", ""],
  ["us pharma companies", ""],
])
  assert.equal(regionTag(keyword), tag, keyword);
for (const [keyword, cluster] of [
  ["clean beauty companies", "Core category (Generic)"],
  ["facial clean up near me", "Where to buy"],
  ["how to clean air fryer", "How to use and after purchase"],
  ["safety razor", "Core category (Generic)"],
  ["order of night skin care routine", "Core category (Generic)"],
  ["skin care routine order", "Core category (Generic)"],
  ["order sunscreen", "Where to buy"],
])
  assert.equal(clusterOf(keyword), cluster, keyword);
// A cluster's split counts every keyword-and-place pair, and still totals 100.
const group = placeSpread([
  at("Kerala", "serum", "oil"),
  at("Punjab", "serum"),
  at("Goa", "oil"),
]);
assert.deepEqual(group(["serum", "oil"]).percents, [25, "", 25, 50, "", ""]);
assert.deepEqual(group([]).percents, [0, "", 0, 0, "", ""]);
// Found in the Atomberg fan keywords.
for (const [keyword, cluster] of [
  ["atomberg warranty", "How to use and after purchase"],
  ["atomberg customer care number", "How to use and after purchase"],
  ["atomberg fan repair", "How to use and after purchase"],
  ["atomberg service center near me", "How to use and after purchase"],
  ["1200mm fan", "Spec and variant"],
  ["4 blade ceiling fan", "Spec and variant"],
  ["400 rpm ceiling fan", "Spec and variant"],
  ["12v dc ceiling fan", "Spec and variant"],
  ["ceiling fan 5 star rating", "Spec and variant"],
  ["bldc fan without remote", "Spec and variant"],
  ["ceiling fan power usage", "Doubt and objection"],
  ["ceiling fan how many watt", "Doubt and objection"],
  ["atomberg fan rating", "Review and proof"],
  ["hair repair serum", "Core category (Generic)"],
])
  assert.equal(clusterOf(keyword), cluster, keyword);
// Most keywords flat, a few moving: the month index must still move.
const month = (keyword, last) => `${keyword},100,10,100,${last}`;
const trend = reportBuild(
  [
    {
      name: "India.csv",
      text: [
        "Keyword,search volume,competition index,December 2025,January 2026",
        month("a", 100),
        month("b", 100),
        month("c", 200),
      ].join("\n"),
    },
    {
      name: "Keyword input.csv",
      text: "Keyword,Website\na,https://www.example.com",
    },
  ],
  "",
);
assert.equal(Math.round(trend.locations[0].seasonality[1].index), 126);
assert.deepEqual(trend.websiteHosts, ["example.com"]);
for (const [keyword, cluster] of [
  ["lakme red lipstick", "Spec and variant"],
  ["lipstick shades", "Spec and variant"],
  ["black spot remove cream", "Core category (Generic)"],
  ["pharma distributors", "Where to buy"],
])
  assert.equal(clusterOf(keyword), cluster, keyword);
const tags = {
  brands: "Lakme, Jovees",
  side: "Client, Competitor",
  region: "MMR",
  language: "English",
};
const all = { brand: "", region: "", language: "" };
assert.ok(matchesTags(tags, all));
for (const brand of ["any", "Client", "Competitor"])
  assert.ok(matchesTags(tags, { ...all, brand }), brand);
assert.ok(!matchesTags(tags, { ...all, brand: "none" }));
assert.ok(matchesTags(tags, { ...all, region: "MMR" }));
assert.ok(!matchesTags(tags, { ...all, region: "none" }));
assert.ok(!matchesTags(tags, { ...all, language: "Tamil script" }));
console.log("clusters ok");
