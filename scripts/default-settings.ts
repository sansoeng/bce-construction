/**
 * Site settings used to seed a fresh database (`server/src/db.ts` seeds
 * `server/seed/content.json`) and to prefill the admin Settings tab.
 *
 * Kept in `scripts/` so the public bundle does not ship defaults the server
 * already owns; `scripts/content-entry.ts` reads it once at build time.
 */
export const DEFAULT_SETTINGS: Record<string, unknown> = {
  site: {
    nameEn: "Battambang Construction and Engineering Co., Ltd.",
    nameKm: "ក្រុមហ៊ុន បាត់ដំបង ខនស្ត្រាក់សិន អេន អេនជីនារីង ខូអិលធីឌី",
    shortName: "BCE",
    founded: 1995,
    tagline: "Building Cambodia's foundations since 1995",
  },
  contact: {
    phones: ["012 932 700", "017 222 205", "012 867 475", "070 867 475"],
    email: "bcebtb999@gmail.com",
    telegram: "@thendLP",
    facebook: "",
    youtube: "",
    address: "Ang Village, Sangkat O'Char, Battambang City, Battambang Province, Kingdom of Cambodia",
    hours: "Monday – Sunday, 6:30 AM – 5:30 PM",
  },
  seo: {
    title: "BCE — Battambang Construction and Engineering Co., Ltd.",
    description:
      "Ready-mix concrete, piling, civil construction, concrete slab works and fleet hire across Cambodia, building from Battambang since 1995 — 13 provinces and Phnom Penh.",
    ogImage: "/Image/bce/hero_batching_plant.webp",
  },
  features: {
    leadsEnabled: true,
    aiAssistEnabled: true,
    mediaEnabled: true,
  },
};
