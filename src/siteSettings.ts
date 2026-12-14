/**
 * Live company settings. The admin writes these to the API; `contentStore` applies
 * them in place after the bootstrap fetch, and the page remounts. Mutating the
 * arrays in place matters: page modules capture `phones` by reference.
 */

export type SiteSettings = {
  site: {
    nameEn: string;
    nameKm: string;
    shortName: string;
    founded: number;
    tagline: string;
  };
  contact: {
    phones: string[];
    email: string;
    telegram: string;
    /** Optional verified channels; the footer hides an icon until its address is set in the admin. */
    facebook: string;
    youtube: string;
    address: string;
    hours: string;
  };
  seo: {
    title: string;
    description: string;
    ogImage: string;
  };
  features: {
    leadsEnabled: boolean;
    aiAssistEnabled: boolean;
    mediaEnabled: boolean;
  };
};

export const siteSettings: SiteSettings = {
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
      "BCE is a Battambang construction company building across Cambodia since 1995: ready-mix concrete, foundation piling, civil works and equipment hire from our own plants and fleet.",
    ogImage: "/Image/bce/site/quote-plant-banner.webp",
  },
  features: {
    leadsEnabled: true,
    aiAssistEnabled: true,
    mediaEnabled: true,
  },
};

const nonEmpty = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;

const setMeta = (selector: string, content: string) => {
  if (typeof document === "undefined" || !content) return;
  const element = document.querySelector<HTMLMetaElement>(selector);
  if (element) element.content = content;
};

export const applySiteSettings = (patch: Partial<SiteSettings>) => {
  const contact = patch.contact;
  if (contact) {
    if (Array.isArray(contact.phones) && contact.phones.some(nonEmpty)) {
      siteSettings.contact.phones.length = 0;
      siteSettings.contact.phones.push(...contact.phones.filter(nonEmpty));
    }
    if (nonEmpty(contact.email)) siteSettings.contact.email = contact.email;
    if (nonEmpty(contact.telegram)) siteSettings.contact.telegram = contact.telegram;
    if (nonEmpty(contact.facebook)) siteSettings.contact.facebook = contact.facebook;
    if (nonEmpty(contact.youtube)) siteSettings.contact.youtube = contact.youtube;
    if (nonEmpty(contact.address)) siteSettings.contact.address = contact.address;
    if (nonEmpty(contact.hours)) siteSettings.contact.hours = contact.hours;
  }
  if (patch.site) Object.assign(siteSettings.site, patch.site);
  if (patch.seo) {
    Object.assign(siteSettings.seo, patch.seo);
    setMeta('meta[name="description"]', siteSettings.seo.description);
    setMeta('meta[property="og:description"]', siteSettings.seo.description);
    setMeta('meta[property="og:image"]', siteSettings.seo.ogImage);
  }
  if (patch.features) Object.assign(siteSettings.features, patch.features);
};

export const telegramHandle = () => siteSettings.contact.telegram.replace(/^@/, "");
