/**
 * Homepage content.
 *
 * Every headline, paragraph, figure, button label and photo on the home page
 * lives here. The bundled defaults render first; the API then replaces
 * them at runtime through `contentStore`, so the admin console edits the live
 * page without a deploy. Nested objects are replaced as a whole on each
 * bootstrap, and the page remounts (main.tsx keys on the content version).
 */

import { mergeDefaults, registerContentType } from "./contentStore";
import { offerings } from "./company";

export type HomepageIcon =
  | "years"
  | "projects"
  | "clients"
  | "plants"
  | "mixer"
  | "provinces"
  | "pump"
  | "piling";

export const HOMEPAGE_ICONS: HomepageIcon[] = [
  "years",
  "projects",
  "clients",
  "plants",
  "mixer",
  "provinces",
  "pump",
  "piling",
];

/** One panel of the home banner: the photo (or film) behind it and the copy that rides over it. */
export type HeroSlide = {
  /** Mono label above the headline, also printed on the banner's slide rail. */
  label: string;
  /** Display headline, one entry per line. */
  titleLines: string[];
  ctaLabel: string;
  ctaHref: string;
  /** Still shown when the panel has no film. */
  image: string;
  alt: string;
  /** Optional background film; it plays while its panel is on screen and sets how long the panel holds. */
  video: string;
  /** First frame of the film, shown until it can play. */
  poster: string;
  /** object-position for the photo, e.g. "50% 40%". */
  position: string;
};

export type HomepageContent = {
  loader: {
    word: string;
    titleLines: string[];
    locationLines: string[];
    statusLines: string[];
  };
  hero: {
    /** Vertical banner slider, after olympic.no: one message per panel, advanced by its own film or a timer. */
    slides: HeroSlide[];
    image: string;
    imageAlt: string;
    newsKicker: string;
    newsTitle: string;
    newsHref: string;
    newsDownload: string;
    newsImage: string;
    newsAlt: string;
  };
  about: {
    image: string;
    imageAlt: string;
    intro: string;
    ctaLabel: string;
    ctaHref: string;
    titleSegments: { text: string; label: string; icon: HomepageIcon; href: string }[];
    titleClosing: string;
  };
  expertise: {
    kicker: string;
    lead: string;
    scrollLabel: string;
    titleLines: string[];
  };
  glance: {
    title: string;
    stats: { value: number; suffix: string; label: string; note: string; icon: HomepageIcon }[];
    partnersTitle: string;
  };
  commitments: {
    label: string;
    image: string;
    imageAlt: string;
    ctaLabel: string;
    ctaHref: string;
    items: { lines: string[]; text: string }[];
  };
  projects: {
    titleLines: string[];
    ctaLabel: string;
    ctaHref: string;
  };
  coverage: {
    titleLines: string[];
    image: string;
    imageAlt: string;
    intro: string;
    hint: string;
    story: { label: string; lead: string }[];
    fleetNote: string;
    credit: string;
  };
  why: {
    eyebrow: string;
    beliefs: { word: string; tag: string }[];
  };
  quote: {
    /** Legacy photo field from the old image band; the closing section is typographic now. Kept for older documents. */
    image: string;
    title: string;
    text: string;
    ctaLabel: string;
    ctaHref: string;
  };
  footer: {
    columns: { title: string; links: { label: string; href: string }[] }[];
    enquiryTitle: string;
    enquiryText: string;
    primaryLabel: string;
    primaryHref: string;
    callLabel: string;
    officeTitle: string;
    hotlinesLabel: string;
    socialLabel: string;
    /** The design credit in the legal bar. */
    creditLabel: string;
  };
};

export const DEFAULT_HOMEPAGE: HomepageContent = {
  loader: {
    word: "BCE., LTD.",
    titleLines: ["Construction company", "Infrastructure & building"],
    locationLines: ["Battambang", "Cambodia"],
    statusLines: ["Loading", "0%"],
  },
  hero: {
    slides: [
      {
        label: "BCE in Brief",
        titleLines: ["Building on strength.", "Delivering with trust."],
        ctaLabel: "Explore our business",
        ctaHref: "/businesses",
        image: "/Image/bce/site/hero-slide-01.webp",
        alt: "BCE concrete mixer truck fleet lined up in front of the Battambang batching plant",
        video: "/video/hero_highlight-2026-12-15-v3.mp4",
        poster: "/video/hero_highlight-poster-2026-12-15-v3.webp",
        position: "50% 45%",
      },
      {
        label: "Ready-Mix Concrete Supply",
        titleLines: ["Concrete batched", "to specification."],
        ctaLabel: "Ready-Mix Concrete",
        ctaHref: "/business/ready-mix-concrete",
        image: "/Image/bce/site/hero-slide-02-rmc-2026.webp",
        alt: "BCE batching plant loading ready-mix concrete mixer trucks in Battambang",
        video: "",
        poster: "",
        position: "50% 50%",
      },
      {
        label: "Foundation Piling",
        titleLines: ["Foundations built", "for strength."],
        ctaLabel: "Foundation Piling",
        ctaHref: "/business/piling",
        image: "/Image/bce/site/hero-piling-2026.webp",
        alt: "BCE piling rigs installing reinforced concrete piles on a foundation site",
        video: "",
        poster: "",
        position: "50% 55%",
      },
      {
        label: "Civil Construction",
        titleLines: ["Civil works built", "to last."],
        ctaLabel: "Civil Construction",
        ctaHref: "/business/construction",
        image: "/Image/bce/site/bd-const-hero.webp",
        alt: "Aerial view of the completed NASLA academic complex constructed by BCE",
        video: "",
        poster: "",
        position: "50% 50%",
      },
      {
        label: "Concrete Slab Works",
        titleLines: ["Slabs placed", "to specification."],
        ctaLabel: "Concrete Slab Works",
        ctaHref: "/business/concrete-slab-works",
        image: "/Image/bce/site/bd-slab-hero.webp",
        alt: "BCE boom pump and crew placing and finishing a large industrial concrete slab",
        video: "",
        poster: "",
        position: "50% 50%",
      },
      {
        label: "Truck & Equipment Rental",
        titleLines: ["Our own fleet,", "ready to mobilise."],
        ctaLabel: "Truck & Equipment Rental",
        ctaHref: "/business/equipment-rental",
        image: "/Image/bce/site/bd-rental-hero.webp",
        alt: "BCE dual boom pumps and concrete mixer trucks mobilised on a project site",
        video: "",
        poster: "",
        position: "50% 50%",
      },
    ],
    image: "/Image/bce/site/about-plant-portrait.webp",
    imageAlt: "BCE batching plant and mixer truck ready for dispatch",
    newsKicker: "Company profile",
    newsTitle: "Download the BCE Corporate Profile 2026",
    newsHref: "/docs/BCE_Corporate_Profile_2026_web.pdf",
    newsDownload: "BCE_Corporate_Profile_2026_web.pdf",
    newsImage: "/Image/bce/site/news-profile-thumb.webp",
    newsAlt: "Completed NASLA academic building complex delivered by BCE",
  },
  about: {
    image: "/Image/bce/site/about-plant-portrait.webp",
    imageAlt: "BCE batching plant silos and mixer truck in Battambang",
    intro:
      "BCE is a Battambang-based engineering and construction company, building across Cambodia since 1995 with modern equipment and a skilled team.",
    ctaLabel: "See more about us",
    ctaHref: "/about",
    titleSegments: [
      { text: "We supply ready-mix concrete", label: "Ready-Mix Concrete", icon: "plants", href: "/business/ready-mix-concrete" },
      { text: "foundation piling", label: "Foundation Piling", icon: "piling", href: "/business/piling" },
      { text: "civil construction", label: "Civil Construction", icon: "projects", href: "/business/construction" },
      { text: "slab works", label: "Concrete Slab Works", icon: "pump", href: "/business/concrete-slab-works" },
      { text: "and equipment rental", label: "Equipment Rental", icon: "mixer", href: "/business/equipment-rental" },
    ],
    titleClosing: "across Cambodia.",
  },
  expertise: {
    kicker: "Core business",
    lead: "Concrete supply, piling, construction, slab works and equipment rental under one roof.",
    scrollLabel: "Scroll to explore",
    titleLines: ["Our core", "business offering"],
  },
  glance: {
    title: "BCE at a glance 2025–2026",
    stats: [
      { value: 30, suffix: "+", label: "Years of experience", note: "Established 1995", icon: "years" },
      { value: 128, suffix: "", label: "Projects Completed in 2025", note: "", icon: "projects" },
      { value: 1564, suffix: "", label: "Clients served in 2025", note: "", icon: "clients" },
      { value: 14, suffix: "", label: "Locations served", note: "13 provinces + Phnom Penh", icon: "provinces" },
      { value: 4, suffix: "", label: "Batching plants", note: "70 m³/hr each · Battambang", icon: "plants" },
      { value: 41, suffix: "", label: "Mixer trucks", note: "", icon: "mixer" },
      { value: 8, suffix: "", label: "Concrete pump trucks", note: "Boom reach up to 48m", icon: "pump" },
      { value: 7, suffix: "", label: "Hydraulic piling rigs", note: "Bore & hammer rigs", icon: "piling" },
    ],
    partnersTitle: "Trusted partners & clients",
  },
  commitments: {
    label: "HSE & Operational Commitments",
    image: "/assets/slider-3@xxxl.webp",
    imageAlt: "BCE HSE and operational commitments",
    ctaLabel: "Explore Quality & HSE",
    ctaHref: "/quality",
    items: [
      {
        lines: ["Protecting", "people"],
        text: "We protect our people, our partners and the communities around every project we undertake.",
      },
      {
        lines: ["Working", "safely"],
        text: "Safe operations and a well-maintained fleet, run by a skilled and experienced team.",
      },
      {
        lines: ["Respecting", "the environment"],
        text: "We build today while protecting resources for future generations, through environmental responsibility and resource efficiency.",
      },
      {
        lines: ["Delivering", "quality"],
        text: "Built to last. From certified batching to precision placement, laboratory quality control ensures every structure remains strong, durable and enduring.",
      },
      {
        lines: ["Building", "trust"],
        text: "Stronger together. We grow alongside our clients, partners and suppliers through long-term relationships built on trust, respect and mutual success.",
      },
    ],
  },
  projects: {
    titleLines: ["Selected", "Projects"],
    ctaLabel: "See all projects",
    ctaHref: "/projects",
  },
  coverage: {
    titleLines: ["Everywhere You Build,", "We’ve Got You Covered."],
    image: "/Image/bce/site/home-coverage.webp",
    imageAlt: "Aerial view of a major BCE provincial infrastructure project in Cambodia",
    intro:
      "We go where you build. With strong equipment capacity, experienced teams and reliable coordination, we support projects across 13 provinces and Phnom Penh.",
    hint: "Click on a province to see more details",
    story: [
      { label: "Locations Served", lead: "13 provinces and Phnom Penh, served since establishment" },
      { label: "Years of Experience", lead: "Based in Battambang since 1995" },
      { label: "Projects Completed in 2025", lead: "Across Cambodia" },
      { label: "Plants, Vehicles & Equipment.", lead: "Company-owned batching plants, vehicles and construction equipment" },
    ],
    fleetNote: "Plus our own piling rigs.",
    credit: "Boundaries © OpenStreetMap contributors · Completed projects across Cambodia",
  },
  why: {
    eyebrow: "Why choose BCE",
    beliefs: [
      { word: "Quality", tag: "Tested at every stage" },
      { word: "Capacity", tag: "Our own plants and fleet" },
      { word: "Trust", tag: "Partners for the long term" },
    ],
  },
  quote: {
    image: "/Image/bce/site/quote-plant-banner.webp",
    title: "Planning a project? Request a quotation.",
    text: "Tell us your site, scope and schedule for ready-mix concrete, piling, construction, slab works or equipment rental. Our engineers will send a clear quotation from our own plants and fleet.",
    ctaLabel: "Contact us",
    ctaHref: "/contact",
  },
  footer: {
    columns: [
      {
        title: "Company",
        links: [
          { label: "Home", href: "#" },
          { label: "About BCE., Ltd.", href: "/about" },
          { label: "Projects", href: "/projects" },
          { label: "Blog & Insights", href: "/blog" },
          { label: "Coverage", href: "/coverage" },
          { label: "Resources & Downloads", href: "/resources" },
        ],
      },
      {
        title: "Our businesses",
        links: offerings.map((business) => ({ label: business.name, href: `/business/${business.slug}` })),
      },
      {
        title: "Capabilities",
        links: [
          { label: "Quality & capability", href: "/quality" },
          { label: "Laboratory", href: "/quality#laboratory" },
          { label: "Equipment & fleet", href: "/fleet" },
          { label: "Coverage", href: "/coverage" },
        ],
      },
      {
        title: "Work with us",
        links: [
          { label: "Careers & Recruitment", href: "/careers" },
          { label: "Contact us", href: "/contact" },
          { label: "Hire our equipment", href: "/contact?service=equipment-rental" },
        ],
      },
    ],
    enquiryTitle: "Talk to us about your project",
    enquiryText:
      "Tell us your site, scope and schedule. Our engineers will review it and come back with a clear, detailed quotation, supplied from our own plants and fleet.",
    primaryLabel: "Contact us",
    primaryHref: "/contact",
    callLabel: "Call for a Quotation",
    officeTitle: "Battambang · Head office",
    hotlinesLabel: "Sales & Quotations Hotlines",
    socialLabel: "Social & Direct Contact",
    creditLabel: "Design & concept by BCE",
  },
};

/** Live content. Read these values during render; the object is replaced on bootstrap. */
export const homepage: HomepageContent = JSON.parse(JSON.stringify(DEFAULT_HOMEPAGE)) as HomepageContent;

const LEGACY_QUOTE_TEXT =
  "Tell us your site, scope and schedule, whether it is ready-mix concrete, piling, construction, slab works or equipment rental. Our engineers will review it and come back with a clear, detailed quotation, supplied from our own plants and fleet across Cambodia.";
const SUMMARY_QUOTE_TEXT =
  "Tell us your site, scope and schedule for ready-mix concrete, piling, construction, slab works or equipment rental. Our engineers will send a clear quotation from our own plants and fleet.";

// The API still carries the original glance labels and duplicate notes; trim them on render (EN and KM) until an editor saves the document.
const LEGACY_GLANCE: Record<string, { label?: string; note?: string }> = {
  "Projects Completed in 2025": { note: "" },
  "Clients served": { label: "Clients served in 2025", note: "" },
  "Provinces served": { label: "Locations served" },
  "Mixer trucks": { note: "" },
  "គម្រោងបានបញ្ចប់ក្នុងឆ្នាំ ២០២៥": { note: "" },
  "អតិថិជនដែលបានបម្រើ": { label: "អតិថិជនដែលបានបម្រើក្នុងឆ្នាំ ២០២៥", note: "" },
  "ខេត្តដែលបានបម្រើ": { label: "ទីតាំងដែលបានបម្រើ" },
  "រថយន្តលាយបេតុង": { note: "" },
};

registerContentType("homepage", (items) => {
  const first = items[0];
  if (!first || typeof first !== "object" || Array.isArray(first)) return;
  const merged = mergeDefaults(DEFAULT_HOMEPAGE, first);
  // The API still carries the original long quote paragraph; replace the exact legacy sentence with the shorter one.
  if (merged.quote.text === LEGACY_QUOTE_TEXT) merged.quote.text = SUMMARY_QUOTE_TEXT;
  for (const stat of merged.glance.stats) {
    const legacy = LEGACY_GLANCE[stat.label];
    if (!legacy) continue;
    if (legacy.label) stat.label = legacy.label;
    if (legacy.note !== undefined) stat.note = legacy.note;
  }
  Object.assign(homepage, merged);
}, DEFAULT_HOMEPAGE);
