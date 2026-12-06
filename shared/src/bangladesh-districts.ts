export const checkoutDeliveryAreas = ["inside-dhaka", "outside-dhaka"] as const;
export type CheckoutDeliveryArea = (typeof checkoutDeliveryAreas)[number];

export function isDhakaDistrictRule(rule: { scope: string; district?: string | null | undefined; division?: string | null | undefined }) {
  return rule.scope === "district" && normalizeBangladeshRegion(rule.district) === "dhaka" && normalizeBangladeshRegion(rule.division) === "dhaka";
}

// Bangladesh National Portal district directory: https://bangladesh.gov.bd/views/district-list
const districtNames = {
  Barishal: ["Barguna", "Barishal", "Bhola", "Jhalokati", "Patuakhali", "Pirojpur"],
  Chattogram: ["Bandarban", "Brahmanbaria", "Chandpur", "Chattogram", "Cox's Bazar", "Cumilla", "Feni", "Khagrachhari", "Lakshmipur", "Noakhali", "Rangamati"],
  Dhaka: ["Dhaka", "Faridpur", "Gazipur", "Gopalganj", "Kishoreganj", "Madaripur", "Manikganj", "Munshiganj", "Narayanganj", "Narsingdi", "Rajbari", "Shariatpur", "Tangail"],
  Khulna: ["Bagerhat", "Chuadanga", "Jashore", "Jhenaidah", "Khulna", "Kushtia", "Magura", "Meherpur", "Narail", "Satkhira"],
  Mymensingh: ["Jamalpur", "Mymensingh", "Netrakona", "Sherpur"],
  Rajshahi: ["Bogura", "Chapainawabganj", "Joypurhat", "Naogaon", "Natore", "Pabna", "Rajshahi", "Sirajganj"],
  Rangpur: ["Dinajpur", "Gaibandha", "Kurigram", "Lalmonirhat", "Nilphamari", "Panchagarh", "Rangpur", "Thakurgaon"],
  Sylhet: ["Habiganj", "Moulvibazar", "Sunamganj", "Sylhet"],
};

export const bangladeshDistricts = Object.entries(districtNames).map(([division, districts]) => ({
  division,
  districts: districts.map((district) => ({ district, division, code: district.toLowerCase().replaceAll("'", "").replaceAll(" ", "-") })),
}));

const districtsByCode = new Map(bangladeshDistricts.flatMap(({ districts }) => districts.map((district) => [district.code, district])));

export const findBangladeshDistrict = (code: string) => districtsByCode.get(code);

const legacyNames: Readonly<Record<string, string>> = {
  barisal: "barishal", bogra: "bogura", chittagong: "chattogram", comilla: "cumilla",
  jessore: "jashore", jhalakathi: "jhalokati", maulvibazar: "moulvibazar", netrokona: "netrakona",
  "chapai nawabganj": "chapainawabganj", "cox’s bazar": "cox's bazar",
};

export function normalizeBangladeshRegion(name?: string | null) {
  const normalized = name?.normalize("NFC").trim().toLowerCase().replace(/\s+/gu, " ") ?? "";
  return Object.hasOwn(legacyNames, normalized) ? legacyNames[normalized]! : normalized;
}

export function districtSearchTerms(district: string) {
  const canonical = normalizeBangladeshRegion(district);
  return [canonical, ...Object.keys(legacyNames).filter((name) => legacyNames[name] === canonical)]
    .map((name) => name.split(/[^a-z]+/u)[0] ?? name);
}
