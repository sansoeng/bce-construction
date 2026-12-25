import { DEFAULT_HOMEPAGE, HOMEPAGE_ICONS } from "../homepage";
import { DEFAULT_QUALITY } from "../quality";
import { DEFAULT_ABOUT } from "../about";
import { DEFAULT_PARTNERS } from "../partners";

export type FieldType =
  | "text"
  | "textarea"
  | "number"
  | "select"
  | "boolean"
  | "list"
  | "objectList"
  | "group"
  | "image";

export type Field = {
  key: string;
  label: string;
  type: FieldType;
  hint?: string;
  placeholder?: string;
  options?: string[];
  fields?: Field[];
  itemFields?: Field[];
  itemLabel?: string;
  required?: boolean;
  rows?: number;
  wide?: boolean;
  /** Set false for paths, colours, links and other values that are the same in both languages. */
  locale?: boolean;
  /** Frame the image preview at the public site's ratio, e.g. "16 / 9". The whole image is always shown. */
  aspect?: string;
  /** Render each list item as a multiline paragraph instead of a single-line field. */
  multiline?: boolean;
};

/** A titled group of fields, rendered as its own card in the editor. */
export type ContentSection = {
  id: string;
  title: string;
  hint?: string;
  keys: string[];
};

export type ContentSchema = {
  type: string;
  label: string;
  singular: string;
  description: string;
  icon: string;
  titleKey: string;
  slugKey: string;
  fields: Field[];
  /** The editor cards, in order. Fields left out land in a closing "More fields" card. */
  sections: ContentSection[];
  defaults: () => Record<string, unknown>;
  /** Top-level fields that should not appear in the Khmer translation form. */
  skipKm?: string[];
  /** A single document edited in place (the home page); the list view opens it directly. */
  singleton?: boolean;
  /** Split the editor cards into tabs instead of one long scroll. */
  tabs?: boolean;
  /** Underlying document type when this editor manages a slice of another singleton (e.g. fleet inside quality). */
  storageType?: string;
  /** Property key inside the parent document edited by this schema. */
  sliceKey?: string;
  /** Hide from top-level sidebar navigation (e.g. Home services, edited inside Homepage). */
  hiddenFromNav?: boolean;
};

const projectCategories = [
  "Ready-Mix Concrete",
  "Piling",
  "Construction",
  "Concrete Slab Works",
  "Truck & Equipment Rental",
];

const valueIcons = [
  "plant",
  "lab",
  "record",
  "truck",
  "rig",
  "blueprint",
  "shield",
  "helmet",
  "rain",
  "layers",
  "grid",
  "wrench",
  "pin",
];

// The Fleet by job card marks: production, placing, foundations and lifting/site support.
const machineIcons = ["plant", "pump", "truck", "loader", "rig", "crane", "tower", "lab", "lift"];

// The strategic pillars' marks on About: the same line set the business values use, plus the two cranes.
const pillarIcons = [...valueIcons, "tower", "crane"];

export const SCHEMAS: Record<string, ContentSchema> = {
  projects: {
    type: "projects",
    label: "Projects",
    singular: "Project",
    description: "Portfolio records shown on the Projects page and the home page highlights.",
    icon: "◫",
    titleKey: "name",
    slugKey: "slug",
    hiddenFromNav: true,
    defaults: () => ({
      slug: "",
      name: "",
      owner: "",
      location: "",
      period: "",
      category: "Construction",
      summary: "",
      scope: [],
      gallery: [],
      highlights: [],
      equipment: [],
      technical: [],
      outcome: "",
      sample: false,
    }),
    skipKm: ["slug", "category", "sample"],
    sections: [
      { id: "basics", title: "Project details", hint: "Name, reference and the facts shown beside the summary." , keys: ["name", "slug", "category", "owner", "location", "period"] },
      { id: "summary", title: "Summary & scope", hint: "The opening statement and the scope rows on the project page.", keys: ["summary", "scope"] },
      { id: "gallery", title: "Gallery", hint: "The first image is the cover; the rest fill the gallery grid.", keys: ["gallery"] },
      { id: "highlights", title: "Highlights", hint: "The counted figures under “Project highlights”.", keys: ["highlights"] },
      { id: "technical", title: "Equipment & technical details", hint: "The ruled lists in the Details section.", keys: ["equipment", "technical"] },
      { id: "outcome", title: "Outcome", hint: "The closing statement at the end of the page.", keys: ["outcome", "sample"] },
    ],
    fields: [
      { key: "name", label: "Project name", type: "text", required: true, wide: true },
      { key: "slug", label: "URL slug", type: "text", required: true, hint: "Lowercase letters, numbers and hyphens." },
      { key: "category", label: "Category", type: "select", options: projectCategories },
      { key: "owner", label: "Owner / client", type: "text" },
      { key: "location", label: "Location", type: "text" },
      { key: "period", label: "Period", type: "text", placeholder: "Feb 2024 – Sep 2024" },
      { key: "summary", label: "Summary", type: "textarea", rows: 4, wide: true },
      { key: "scope", label: "Scope of work", type: "list", hint: "One line per scope item." },
      { key: "gallery", label: "Gallery", type: "objectList", itemLabel: "Image", itemFields: [
        { key: "image", label: "Image", type: "image", aspect: "4 / 3" },
        { key: "caption", label: "Caption", type: "text" },
      ] },
      { key: "highlights", label: "Highlights", type: "objectList", itemLabel: "Figure", itemFields: [
        { key: "value", label: "Value", type: "text" },
        { key: "unit", label: "Unit", type: "text" },
        { key: "label", label: "Label", type: "text" },
        { key: "note", label: "Note", type: "text" },
      ] },
      { key: "equipment", label: "Equipment used", type: "objectList", itemLabel: "Equipment", itemFields: [
        { key: "name", label: "Name", type: "text" },
        { key: "count", label: "Count", type: "number" },
      ] },
      { key: "technical", label: "Technical details", type: "objectList", itemLabel: "Detail", itemFields: [
        { key: "label", label: "Label", type: "text" },
        { key: "value", label: "Value", type: "text" },
      ] },
      { key: "outcome", label: "Outcome", type: "textarea", rows: 3, wide: true },
      { key: "sample", label: "Sample content", type: "boolean", hint: "Shows the sample tag on the public page." },
    ],
  },

  posts: {
    type: "posts",
    label: "Journal",
    singular: "Article",
    description: "Insights and company news shown on the Journal page.",
    icon: "✎",
    titleKey: "title",
    slugKey: "slug",
    defaults: () => ({
      slug: "",
      title: "",
      category: "Concrete Technology",
      year: String(new Date().getFullYear()),
      date: "",
      readTime: "5 min read",
      image: "",
      alt: "",
      excerpt: "",
      content: { intro: "", sections: [], takeaways: [] },
      author: { name: "", role: "" },
      sample: false,
    }),
    skipKm: ["slug", "category", "year", "date", "readTime", "sample"],
    sections: [
      { id: "article", title: "Article", hint: "Title, filing and display metadata.", keys: ["title", "slug", "category", "year", "date", "readTime"] },
      { id: "cover", title: "Cover image", hint: "The image and its alternative text.", keys: ["image", "alt"] },
      { id: "body", title: "Body", hint: "Excerpt, author and the structured article body.", keys: ["excerpt", "author", "content"] },
      { id: "review", title: "Review", hint: "Clear this once BCE has approved the article.", keys: ["sample"] },
    ],
    fields: [
      { key: "title", label: "Title", type: "text", required: true, wide: true },
      { key: "slug", label: "URL slug", type: "text", required: true },
      { key: "category", label: "Category", type: "text" },
      { key: "year", label: "Year", type: "text" },
      { key: "date", label: "Display date", type: "text", placeholder: "15 April 2026" },
      { key: "readTime", label: "Read time", type: "text" },
      { key: "image", label: "Cover image", type: "image", wide: true, aspect: "16 / 9" },
      { key: "alt", label: "Image alt text", type: "text", wide: true },
      { key: "excerpt", label: "Excerpt", type: "textarea", rows: 3, wide: true },
      { key: "author", label: "Author", type: "group", fields: [
        { key: "name", label: "Name", type: "text" },
        { key: "role", label: "Role", type: "text" },
      ] },
      { key: "content", label: "Article body", type: "group", fields: [
        { key: "intro", label: "Introduction", type: "textarea", rows: 4, wide: true },
        { key: "sections", label: "Sections", type: "objectList", itemLabel: "Section", itemFields: [
          { key: "heading", label: "Heading", type: "text", wide: true },
          { key: "body", label: "Paragraphs", type: "list", multiline: true, hint: "Each item appears as its own paragraph." },
          { key: "callout", label: "Callout (optional)", type: "textarea", rows: 2, wide: true },
        ] },
        { key: "takeaways", label: "Key takeaways (optional)", type: "list", hint: "Each item appears as a bullet point." },
      ] },
      { key: "sample", label: "Sample content", type: "boolean", hint: "Shows the illustrative-draft notice on the public page." },
    ],
  },

  vacancies: {
    type: "vacancies",
    label: "Careers",
    singular: "Vacancy",
    description: "Open roles shown on the Careers page.",
    icon: "◆",
    titleKey: "title",
    slugKey: "id",
    defaults: () => ({
      id: "",
      title: "",
      department: "Operations & Batching",
      location: "Battambang Central Plant",
      type: "Full-Time",
      deadline: "",
      overview: "",
      duties: [],
      qualifications: [],
    }),
    skipKm: ["id", "department", "location", "type", "deadline"],
    sections: [
      { id: "role", title: "Role", hint: "Title, reference and the listing metadata.", keys: ["title", "id", "department", "location", "type", "deadline"] },
      { id: "description", title: "Description", hint: "The overview and the two lists on the job page.", keys: ["overview", "duties", "qualifications"] },
    ],
    fields: [
      { key: "title", label: "Role title", type: "text", required: true, wide: true },
      { key: "id", label: "URL id", type: "text", required: true },
      { key: "department", label: "Department", type: "text" },
      { key: "location", label: "Location", type: "text" },
      { key: "type", label: "Type", type: "select", options: ["Full-Time", "Part-Time", "Contract", "Internship"] },
      { key: "deadline", label: "Deadline", type: "text" },
      { key: "overview", label: "Overview", type: "textarea", rows: 4, wide: true },
      { key: "duties", label: "Duties", type: "list" },
      { key: "qualifications", label: "Qualifications", type: "list" },
    ],
  },

  resources: {
    type: "resources",
    label: "Resources",
    singular: "Document",
    description: "Downloadable profiles, brochures, certificates and policies.",
    icon: "⇩",
    titleKey: "title",
    slugKey: "id",
    defaults: () => ({
      id: "",
      title: "",
      category: "technical",
      categoryLabel: "Brochures & Technical Documents",
      description: "",
      fileFormat: "PDF",
      fileSize: "",
      language: "Bilingual (EN / KM)",
      revisionDate: "",
      year: String(new Date().getFullYear()),
      downloadUrl: "",
    }),
    skipKm: ["id", "category", "fileFormat", "fileSize", "language", "revisionDate", "year", "downloadUrl", "comingSoon"],
    sections: [
      { id: "document", title: "Document", hint: "Title, category and the summary shown in the list.", keys: ["title", "id", "category", "categoryLabel", "description"] },
      { id: "file", title: "File", hint: "Format, size and the download link.", keys: ["fileFormat", "fileSize", "language", "revisionDate", "year", "downloadUrl"] },
    ],
    fields: [
      { key: "title", label: "Title", type: "text", required: true, wide: true },
      { key: "id", label: "URL id", type: "text", required: true },
      { key: "category", label: "Category", type: "select", options: ["profile", "technical", "licenses"] },
      { key: "categoryLabel", label: "Category label", type: "text" },
      { key: "description", label: "Description", type: "textarea", rows: 3, wide: true },
      { key: "fileFormat", label: "Format", type: "text" },
      { key: "fileSize", label: "File size", type: "text" },
      { key: "language", label: "Language", type: "text" },
      { key: "revisionDate", label: "Revision", type: "text" },
      { key: "year", label: "Year", type: "text" },
      { key: "downloadUrl", label: "Download URL", type: "text", wide: true },
      { key: "comingSoon", label: "Coming soon", type: "boolean", hint: "Shows a Coming Soon label until the document is ready; turn it off to show Request This Document." },
    ],
  },

  businesses: {
    type: "businesses",
    label: "Business pages",
    singular: "Business page",
    description: "The five detail pages behind Our Businesses.",
    icon: "▤",
    titleKey: "name",
    slugKey: "slug",
    hiddenFromNav: true,
    defaults: () => ({
      slug: "",
      name: "",
      tagline: "",
      heroImage: "",
      heroAlt: "",
      intro: "",
      valuesKicker: "Why BCE",
      valuesTitle: "",
      values: [],
      solutionsKicker: "Our solutions",
      solutionsTitle: "",
      solutionsLead: "",
      solutions: [],
      capacityKicker: "Capacity",
      capacityTitle: "",
      capacityCopy: "",
      figures: [],
      prepare: [],
      projects: [],
    }),
    skipKm: ["slug", "projects"],
    sections: [
      { id: "identity", title: "Identity", hint: "Name, hero image and the opening statement.", keys: ["name", "slug", "tagline", "heroImage", "heroAlt", "intro"] },
      { id: "values", title: "Why BCE", hint: "The value cards that follow the introduction.", keys: ["valuesKicker", "valuesTitle", "values"] },
      { id: "solutions", title: "Solutions", hint: "The solution list with its photos.", keys: ["solutionsKicker", "solutionsTitle", "solutionsLead", "solutions"] },
      { id: "capacity", title: "Capacity", hint: "The figures shown beneath the solutions.", keys: ["capacityKicker", "capacityTitle", "capacityCopy", "figures"] },
      { id: "prepare", title: "What to send us", hint: "The checklist shown before the quotation call to action; translate it in the ខ្មែរ tab.", keys: ["prepare"] },
      { id: "projects", title: "Related projects", hint: "Project slugs cross-sold at the end of the page.", keys: ["projects"] },
    ],
    fields: [
      { key: "name", label: "Business name", type: "text", required: true },
      { key: "slug", label: "URL slug", type: "text", required: true },
      { key: "tagline", label: "Tagline", type: "text" },
      { key: "heroImage", label: "Hero image", type: "image", wide: true, aspect: "16 / 9" },
      { key: "heroAlt", label: "Hero alt text", type: "text", wide: true },
      { key: "intro", label: "Introduction", type: "textarea", rows: 4, wide: true },
      { key: "valuesKicker", label: "Values kicker", type: "text" },
      { key: "valuesTitle", label: "Values title", type: "text" },
      { key: "values", label: "Why BCE", type: "objectList", itemLabel: "Value", itemFields: [
        { key: "title", label: "Title", type: "text" },
        { key: "icon", label: "Icon", type: "select", options: valueIcons },
        { key: "text", label: "Text", type: "textarea", rows: 3 },
      ] },
      { key: "solutionsKicker", label: "Solutions kicker", type: "text" },
      { key: "solutionsTitle", label: "Solutions title", type: "text" },
      { key: "solutionsLead", label: "Solutions lead", type: "textarea", rows: 3, wide: true },
      { key: "solutions", label: "Solutions", type: "objectList", itemLabel: "Solution", itemFields: [
        { key: "title", label: "Title", type: "text" },
        { key: "text", label: "Text", type: "textarea", rows: 3 },
        { key: "image", label: "Image", type: "image", aspect: "4 / 3" },
        { key: "alt", label: "Alt text", type: "text" },
      ] },
      { key: "capacityKicker", label: "Capacity kicker", type: "text" },
      { key: "capacityTitle", label: "Capacity title", type: "text" },
      { key: "capacityCopy", label: "Capacity copy", type: "textarea", rows: 3, wide: true },
      { key: "figures", label: "Capacity figures", type: "objectList", itemLabel: "Figure", itemFields: [
        { key: "value", label: "Value", type: "text" },
        { key: "label", label: "Label", type: "text" },
      ] },
      { key: "prepare", label: "What to send us (one item per line)", type: "list" },
      { key: "projects", label: "Related project slugs", type: "list" },
    ],
  },
  offerings: {
    type: "offerings",
    label: "Home services",
    singular: "Service card",
    description: "The five service cards used on the home page, footer and quote form.",
    icon: "▦",
    titleKey: "name",
    slugKey: "slug",
    hiddenFromNav: true,
    defaults: () => ({
      slug: "",
      name: "",
      tagline: "",
      intro: "",
      image: "",
      icon: "",
      bg: "#293e8a",
      fg: "#fff",
      details: [],
    }),
    skipKm: ["slug", "bg", "fg", "icon"],
    sections: [
      { id: "card", title: "Service card", hint: "The card's name, copy, photo, icon and colours.", keys: ["name", "slug", "tagline", "intro", "image", "icon", "bg", "fg"] },
      { id: "facts", title: "Key facts", hint: "The bullet rows shown on the card.", keys: ["details"] },
    ],
    fields: [
      { key: "name", label: "Name", type: "text", required: true },
      { key: "slug", label: "URL slug", type: "text", required: true },
      { key: "tagline", label: "Tagline", type: "text" },
      { key: "intro", label: "Introduction", type: "textarea", rows: 3, wide: true },
      { key: "image", label: "Image", type: "image", wide: true, aspect: "4 / 3", hint: "Photo shown on Our Businesses and the business pages." },
      { key: "icon", label: "Home page icon", type: "image", wide: true, aspect: "1 / 1", hint: "Square 3D icon shown on the home page's service panels." },
      { key: "bg", label: "Background colour", type: "text" },
      { key: "fg", label: "Text colour", type: "text" },
      { key: "details", label: "Key facts", type: "list" },
    ],
  },

  quality: {
    type: "quality",
    label: "Quality & Capability",
    singular: "Quality & Capability",
    description: "Every headline, certificate row, concrete grade and photo on the Quality, capability & HSE page.",
    icon: "◉",
    titleKey: "title",
    slugKey: "slug",
    singleton: true,
    tabs: true,
    defaults: () => ({ ...(JSON.parse(JSON.stringify(DEFAULT_QUALITY)) as Record<string, unknown>), title: "Quality, capability & HSE", slug: "home" }),
    skipKm: ["title", "slug"],
    sections: [
      { id: "cover", title: "Cover", hint: "The banner label, headline and photo at the top of the page.", keys: ["cover"] },
      { id: "intro", title: "Introduction", hint: "The grey label, the opening statement and the on-page index.", keys: ["intro"] },
      { id: "laboratory", title: "Laboratory & QA", hint: "The laboratory copy, the five-step process, what the lab tests, and the auto-slider photos.", keys: ["laboratory"] },
      { id: "materials", title: "Raw material certificates", hint: "The certified materials and the auto-slider photos beside them.", keys: ["materials"] },
      { id: "calibration", title: "Calibration", hint: "The calibrated equipment list.", keys: ["calibration"] },
      { id: "hse", title: "HSE commitment", hint: "The statements and the pinned photo shown with each one.", keys: ["hse"] },
      { id: "hse-practice", title: "HSE in practice", hint: "Methods and standards, PPE and inspections shown beneath the commitments.", keys: ["hsePractice"] },
      { id: "engineering", title: "Engineering", hint: "Team size, engineers, coverage and the auto-slider photos.", keys: ["engineering"] },
      { id: "documents", title: "Documents & grades", hint: "The mix design, licence and certificate cards, the concrete grades section, and the request link.", keys: ["documents"] },
    ],
    fields: [
      { key: "cover", label: "", type: "group", fields: [
        { key: "label", label: "Section label", type: "text" },
        { key: "title", label: "Headline", type: "text", wide: true },
        { key: "image", label: "Banner photo", type: "image", wide: true, aspect: "16 / 9" },
        { key: "imageAlt", label: "Banner alt text", type: "text", wide: true },
      ] },

      { key: "intro", label: "", type: "group", fields: [
        { key: "label", label: "Label", type: "text" },
        { key: "text", label: "Statement", type: "textarea", rows: 4, wide: true },
      ] },

      { key: "laboratory", label: "", type: "group", fields: [
        { key: "title", label: "Heading", type: "text", wide: true },
        { key: "copy", label: "Copy", type: "textarea", rows: 4, wide: true },
        { key: "listLabel", label: "List label", type: "text" },
        { key: "steps", label: "Quality process", type: "objectList", itemLabel: "Step", itemFields: [
          { key: "title", label: "Step title", type: "text" },
          { key: "text", label: "Step text", type: "text" },
        ] },
        { key: "tests", label: "What the laboratory tests", type: "objectList", itemLabel: "Test", itemFields: [
          { key: "label", label: "Test", type: "text" },
          { key: "value", label: "How often / result", type: "text" },
        ] },
        { key: "image", label: "Primary photo", type: "image", wide: true, aspect: "4 / 3" },
        { key: "imageAlt", label: "Primary photo alt text", type: "text", wide: true },
        { key: "photos", label: "Extra slider photos (max 4 slides total)", type: "objectList", itemLabel: "Slide", itemFields: [
          { key: "image", label: "Photo", type: "image", aspect: "4 / 3" },
          { key: "imageAlt", label: "Photo alt text", type: "text" },
        ] },
      ] },

      { key: "materials", label: "", type: "group", fields: [
        { key: "title", label: "Heading", type: "text", wide: true },
        { key: "copy", label: "Copy", type: "textarea", rows: 3, wide: true },
        { key: "listLabel", label: "List label", type: "text" },
        { key: "items", label: "Certified materials", type: "objectList", itemLabel: "Material", itemFields: [
          { key: "name", label: "Material", type: "text" },
          { key: "certificate", label: "Certificate", type: "text" },
        ] },
        { key: "image", label: "Primary photo", type: "image", wide: true, aspect: "5 / 6" },
        { key: "imageAlt", label: "Primary photo alt text", type: "text", wide: true },
        { key: "photos", label: "Extra slider photos (max 4 slides total)", type: "objectList", itemLabel: "Slide", itemFields: [
          { key: "image", label: "Photo", type: "image", aspect: "5 / 6" },
          { key: "imageAlt", label: "Photo alt text", type: "text" },
        ] },
      ] },

      { key: "calibration", label: "", type: "group", fields: [
        { key: "title", label: "Heading", type: "text", wide: true },
        { key: "copy", label: "Copy", type: "textarea", rows: 3, wide: true },
        { key: "listLabel", label: "List label", type: "text" },
        { key: "items", label: "Calibrated equipment", type: "objectList", itemLabel: "Equipment", itemFields: [
          { key: "equipment", label: "Equipment", type: "text" },
          { key: "scope", label: "What is calibrated", type: "text" },
        ] },
      ] },

      { key: "engineering", label: "", type: "group", fields: [
        { key: "kicker", label: "Kicker", type: "text" },
        { key: "title", label: "Heading", type: "text" },
        { key: "image", label: "Primary photo", type: "image", wide: true, aspect: "16 / 9" },
        { key: "imageAlt", label: "Primary photo alt text", type: "text", wide: true },
        { key: "photos", label: "Extra slider photos (max 4 slides total)", type: "objectList", itemLabel: "Slide", itemFields: [
          { key: "image", label: "Photo", type: "image", aspect: "16 / 9" },
          { key: "imageAlt", label: "Photo alt text", type: "text" },
        ] },
        { key: "copy", label: "Copy", type: "list", hint: "One paragraph per row.", wide: true },
        { key: "rows", label: "Figures", type: "objectList", itemLabel: "Row", itemFields: [
          { key: "label", label: "Label", type: "text" },
          { key: "value", label: "Value", type: "text" },
        ] },
      ] },

      { key: "hse", label: "", type: "group", fields: [
        { key: "label", label: "Section label", type: "text" },
        { key: "heading", label: "Heading", type: "text", wide: true },
        { key: "items", label: "Commitments", type: "objectList", itemLabel: "Commitment", itemFields: [
          { key: "lines", label: "Title lines", type: "list", hint: "One line per row; they print on separate lines." },
          { key: "text", label: "Statement", type: "textarea", rows: 3 },
          { key: "image", label: "Photo", type: "image", aspect: "4 / 3" },
          { key: "imageAlt", label: "Photo alt text", type: "text" },
        ] },
      ] },

      { key: "hsePractice", label: "", type: "group", fields: [
        { key: "label", label: "Section label", type: "text" },
        { key: "title", label: "Heading", type: "text", wide: true },
        { key: "copy", label: "Paragraph", type: "textarea", rows: 3, wide: true },
        { key: "standards", label: "Methods & standards", type: "objectList", itemLabel: "Method", itemFields: [
          { key: "method", label: "Standard (e.g. ASTM C39)", type: "text", locale: false },
          { key: "use", label: "What it covers", type: "text" },
        ] },
        { key: "ppe", label: "PPE (one item per line)", type: "list" },
        { key: "inspections", label: "Inspections (one item per line)", type: "list" },
      ] },

      { key: "documents", label: "", type: "group", fields: [
        { key: "label", label: "Section label", type: "text" },
        { key: "title", label: "Heading", type: "text", wide: true },
        { key: "text", label: "Introduction", type: "textarea", rows: 3, wide: true },
        { key: "items", label: "Documents", type: "objectList", itemLabel: "Document", itemFields: [
          { key: "title", label: "Title", type: "text" },
          { key: "subtitle", label: "Subtitle", type: "text" },
          { key: "file", label: "File path", type: "text", hint: "A file in /public, e.g. /assets/profile.pdf. Leave empty for a document supplied on request.", locale: false },
          { key: "date", label: "Date", type: "text", locale: false },
          { key: "size", label: "File size", type: "text", hint: "As shown on the card, e.g. 3.6 KB.", locale: false },
          { key: "status", label: "Status", type: "text", hint: "Shown instead of the date and size when there is no file, e.g. On request." },
        ] },
        { key: "gradesText", label: "Grades statement", type: "textarea", rows: 3, wide: true, hint: "The lead line above the concrete grades grid, in its own section below." },
        { key: "grades", label: "Concrete grades", type: "objectList", itemLabel: "Grade", itemFields: [
          { key: "grade", label: "Grade", type: "text", locale: false },
          { key: "strength", label: "Strength", type: "text", locale: false },
          { key: "use", label: "Typical use", type: "text" },
        ] },
        { key: "note", label: "Footnote", type: "text", wide: true },
        { key: "ctaLabel", label: "Request button label", type: "text" },
        { key: "ctaHref", label: "Request button link", type: "text", locale: false },
      ] },
    ],
  },

  fleet: {
    type: "fleet",
    label: "Equipment & fleet",
    singular: "Equipment & fleet",
    description: "Every headline, figure, job group, maintenance card and photo on the Equipment & fleet (/fleet) page.",
    icon: "▤",
    titleKey: "title",
    slugKey: "slug",
    singleton: true,
    tabs: true,
    storageType: "quality",
    sliceKey: "fleet",
    defaults: () => JSON.parse(JSON.stringify(DEFAULT_QUALITY.fleet)) as Record<string, unknown>,
    sections: [
      { id: "cover", title: "Cover & overview", hint: "The banner headline, photo, intro copy and dispatch note.", keys: ["kicker", "title", "image", "imageAlt", "copy", "note"] },
      { id: "figures", title: "Key figures", hint: "The dark capacity figures band (shared with Truck & Equipment Rental).", keys: ["figuresLabel", "figuresTitle", "rows"] },
      { id: "jobs", title: "Fleet by job", hint: "The four equipment groups shown in the sticky showcase.", keys: ["jobsLabel", "jobsTitle", "jobsCopy", "jobs"] },
      { id: "maintenance", title: "Maintenance & operators", hint: "The four cards at the bottom of /fleet and the hire button.", keys: ["maintenanceLabel", "maintenanceTitle", "maintenance", "ctaLabel", "ctaHref"] },
      { id: "gallery", title: "Fleet gallery", hint: "Heading, lead copy, and all machine & lab photos in the 3-column Fleet gallery.", keys: ["galleryLabel", "galleryTitle", "galleryLead", "galleryItems"] },
    ],
    fields: [
      { key: "kicker", label: "Kicker", type: "text" },
      { key: "title", label: "Heading", type: "text" },
      { key: "image", label: "Photo", type: "image", wide: true, aspect: "16 / 9" },
      { key: "imageAlt", label: "Photo alt text", type: "text", wide: true },
      { key: "copy", label: "Copy", type: "list", hint: "One paragraph per row.", wide: true },
      { key: "note", label: "Dispatch note", type: "textarea", rows: 3, wide: true, hint: "Where the fleet mobilises from and how hire is quoted." },
      { key: "figuresLabel", label: "Figures label", type: "text" },
      { key: "figuresTitle", label: "Figures heading", type: "text", wide: true },
      { key: "rows", label: "Equipment & fleet", type: "objectList", itemLabel: "Machine", itemFields: [
        { key: "label", label: "Label", type: "text" },
        { key: "value", label: "Count / capacity", type: "text" },
        { key: "note", label: "Subtitle", type: "text" },
        { key: "image", label: "Photo", type: "image" },
      ] },
      { key: "jobsLabel", label: "Jobs label", type: "text" },
      { key: "jobsTitle", label: "Jobs heading", type: "text", wide: true },
      { key: "jobsCopy", label: "Jobs copy", type: "textarea", rows: 3, wide: true },
      { key: "jobs", label: "Fleet by job", type: "objectList", itemLabel: "Job", itemFields: [
        { key: "title", label: "Name", type: "text" },
        { key: "text", label: "Description", type: "textarea", rows: 2 },
        { key: "icon", label: "Icon", type: "select", options: machineIcons, locale: false },
        { key: "bullets", label: "Key services", type: "list", hint: "One point per row." },
        { key: "image", label: "Photo", type: "image" },
        { key: "imageAlt", label: "Photo alt text", type: "text" },
      ] },
      { key: "maintenanceLabel", label: "Maintenance label", type: "text" },
      { key: "maintenanceTitle", label: "Maintenance heading", type: "text", wide: true },
      { key: "maintenance", label: "Maintenance & operators", type: "objectList", itemLabel: "Point", itemFields: [
        { key: "icon", label: "Icon", type: "select", options: valueIcons, locale: false },
        { key: "title", label: "Title", type: "text" },
        { key: "text", label: "Text", type: "text" },
      ] },
      { key: "ctaLabel", label: "Button label", type: "text" },
      { key: "ctaHref", label: "Button link", type: "text", locale: false },
      { key: "galleryLabel", label: "Gallery label", type: "text" },
      { key: "galleryTitle", label: "Gallery heading", type: "text", wide: true },
      { key: "galleryLead", label: "Gallery lead", type: "textarea", rows: 2, wide: true },
      { key: "galleryItems", label: "Fleet gallery items", type: "objectList", itemLabel: "Gallery item", itemFields: [
        { key: "title", label: "Title", type: "text" },
        { key: "subtitle", label: "Subtitle", type: "text" },
        { key: "image", label: "Photo", type: "image", aspect: "4 / 3" },
      ] },
    ],
  },

  about: {
    type: "about",
    label: "About BCE",
    singular: "About BCE",
    description: "The heritage, Chairwoman’s message, vision, mission, core values, future strategy, Careers band and Explore tiles on the About page.",
    icon: "◈",
    titleKey: "title",
    slugKey: "slug",
    singleton: true,
    tabs: true,
    defaults: () => ({ ...(JSON.parse(JSON.stringify(DEFAULT_ABOUT)) as Record<string, unknown>), title: "About BCE", slug: "about" }),
    skipKm: ["title", "slug"],
    sections: [
      { id: "cover", title: "Cover", hint: "The banner label, headline and photo.", keys: ["cover"] },
      { id: "intro", title: "Introduction", hint: "The opening statement and its two buttons.", keys: ["intro"] },
      { id: "leadership", title: "Leadership", hint: "The leadership grid: each person's portrait, name, role and contact details.", keys: ["leadership"] },
      { id: "story", title: "Milestones", hint: "The horizontal milestones rail shown under Leadership: year, title, text and photo.", keys: ["story"] },
      { id: "vision", title: "Vision & mission", hint: "The two glass boxes over the photo.", keys: ["vision", "mission"] },
      { id: "values", title: "Core values", hint: "The four pillars, each with its photo.", keys: ["values"] },
      { id: "strategy", title: "Future strategy", hint: "Five strategic pillars, each one a card in the slider: title, text and line icon.", keys: ["strategy"] },
      { id: "careers", title: "Careers", hint: "The photo band promoting jobs at BCE, above the Explore tiles: kicker, headline, paragraph, photo and its two buttons.", keys: ["careers"] },
      { id: "zoom", title: "Who we are", hint: "The two statements revealed over the photo grid.", keys: ["zoom"] },
      { id: "explore", title: "Explore tiles", hint: "The two large tiles at the end of the page.", keys: ["explore"] },
    ],
    fields: [
      { key: "cover", label: "", type: "group", fields: [
        { key: "label", label: "Section label", type: "text" },
        { key: "title", label: "Headline", type: "text", wide: true },
        { key: "image", label: "Banner photo", type: "image", wide: true, aspect: "16 / 9" },
        { key: "imageAlt", label: "Banner alt text", type: "text", wide: true },
      ] },

      { key: "intro", label: "", type: "group", fields: [
        { key: "text", label: "Statement", type: "textarea", rows: 4, wide: true },
        { key: "primaryLabel", label: "Primary button label", type: "text" },
        { key: "primaryHref", label: "Primary button link", type: "text", locale: false },
        { key: "secondaryLabel", label: "Secondary button label", type: "text" },
        { key: "secondaryHref", label: "Secondary button link", type: "text", locale: false },
      ] },

      { key: "leadership", label: "", type: "group", fields: [
        { key: "label", label: "Section label", type: "text" },
        { key: "title", label: "Heading", type: "text", wide: true },
        { key: "people", label: "People", type: "objectList", itemLabel: "Person", itemFields: [
          { key: "name", label: "Name", type: "text" },
          { key: "role", label: "Role", type: "text" },
          { key: "phone", label: "Phone", type: "text", locale: false },
          { key: "email", label: "Email", type: "text", locale: false },
          { key: "image", label: "Portrait", type: "image", aspect: "4 / 3" },
          { key: "imageAlt", label: "Portrait alt text", type: "text" },
        ] },
      ] },

      { key: "story", label: "", type: "group", fields: [
        { key: "milestones", label: "Milestones (the rail)", type: "objectList", itemLabel: "Milestone", itemFields: [
          { key: "year", label: "Year", type: "text", locale: false },
          { key: "title", label: "Title", type: "text" },
          { key: "text", label: "What happened", type: "textarea", rows: 3 },
          { key: "image", label: "Photo", type: "image", aspect: "16 / 10" },
          { key: "imageAlt", label: "Photo alt text", type: "text" },
        ] },
      ] },

      { key: "vision", label: "Vision", type: "group", fields: [
        { key: "sectionLabel", label: "Section label", type: "text" },
        { key: "label", label: "Label", type: "text" },
        { key: "statement", label: "Statement", type: "textarea", rows: 3, wide: true },
      ] },

      { key: "mission", label: "Mission", type: "group", fields: [
        { key: "label", label: "Label", type: "text" },
        { key: "statement", label: "Statement", type: "textarea", rows: 3, wide: true },
      ] },

      { key: "values", label: "", type: "group", fields: [
        { key: "sectionLabel", label: "Section label", type: "text" },
        { key: "items", label: "Core values", type: "objectList", itemLabel: "Value", itemFields: [
          { key: "title", label: "Title", type: "text" },
          { key: "text", label: "Text", type: "textarea", rows: 3 },
          { key: "image", label: "Photo", type: "image", aspect: "4 / 3" },
          { key: "imageAlt", label: "Photo alt text", type: "text" },
        ] },
      ] },

      { key: "strategy", label: "", type: "group", fields: [
        { key: "label", label: "Section label", type: "text" },
        { key: "title", label: "Heading", type: "text", wide: true },
        { key: "pillars", label: "Strategic pillars", type: "objectList", itemLabel: "Pillar", hint: "One card each, in the order they appear in the slider. Each card is a paper card with its line icon; no photo.", itemFields: [
          { key: "title", label: "Title", type: "text" },
          { key: "text", label: "Text", type: "textarea", rows: 3 },
          { key: "icon", label: "Icon", type: "select", options: pillarIcons, locale: false },
        ] },
      ] },

      { key: "careers", label: "", type: "group", fields: [
        { key: "label", label: "Section label", type: "text" },
        { key: "title", label: "Headline", type: "text", wide: true },
        { key: "copy", label: "Paragraph", type: "textarea", rows: 3, wide: true },
        { key: "image", label: "Photo", type: "image", wide: true, aspect: "16 / 9" },
        { key: "imageAlt", label: "Photo alt text", type: "text", wide: true },
        { key: "primaryLabel", label: "Primary button label", type: "text" },
        { key: "primaryHref", label: "Primary button link", type: "text", locale: false, hint: "A page path such as /careers." },
        { key: "secondaryLabel", label: "Second button label", type: "text" },
        { key: "secondaryHref", label: "Second button link", type: "text", locale: false },
      ] },

      { key: "zoom", label: "", type: "group", fields: [
        { key: "statements", label: "Statements", type: "list", hint: "Two lines; the photo grid itself stays in code." },
      ] },

      { key: "explore", label: "", type: "group", fields: [
        { key: "label", label: "Section label", type: "text" },
        { key: "tiles", label: "Tiles", type: "objectList", itemLabel: "Tile", itemFields: [
          { key: "label", label: "Kicker", type: "text" },
          { key: "title", label: "Title", type: "text" },
          { key: "href", label: "Link", type: "text", locale: false },
          { key: "image", label: "Photo", type: "image", aspect: "16 / 9" },
          { key: "imageAlt", label: "Photo alt text", type: "text" },
        ] },
      ] },
    ],
  },

  homepage: {
    type: "homepage",
    label: "Homepage",
    singular: "Homepage",
    description: "Every headline, paragraph, figure, photo and button on the home page.",
    icon: "⌂",
    titleKey: "title",
    slugKey: "slug",
    singleton: true,
    tabs: true,
    defaults: () => ({ ...(JSON.parse(JSON.stringify(DEFAULT_HOMEPAGE)) as Record<string, unknown>), title: "Homepage", slug: "home" }),
    skipKm: ["title", "slug"],
    sections: [
      { id: "hero", title: "Hero banner", hint: "The opening slide deck, the About reveal photo and the latest-news card.", keys: ["hero"] },
      { id: "about", title: "About introduction", hint: "The photo, opening paragraph and the core-business sentence.", keys: ["about"] },
      { id: "expertise", title: "Core business intro", hint: "The opening screen before the five service panels slide in.", keys: ["expertise"] },
      { id: "services", title: "Home services", hint: "The five service cards used on the home page, Our Businesses, footer and quote form.", keys: [] },
      { id: "glance", title: "BCE at a glance", hint: "The counted figures and the partners heading. The logo register lives on Clients & partners.", keys: ["glance"] },
      { id: "commitments", title: "HSE & operational commitments", hint: "The pinned photo and the five commitment statements.", keys: ["commitments"] },
      { id: "projects", title: "Selected projects", hint: "The portfolio heading and its call to action. Project cards come from Projects.", keys: ["projects"] },
      { id: "coverage", title: "Coverage", hint: "The map introduction and the story labels over the map.", keys: ["coverage"] },
      { id: "why", title: "Why choose BCE", hint: "The oversized belief words and their tags.", keys: ["why"] },
      { id: "quote", title: "Contact call-to-action", hint: "The closing statement above the footer: kicker, paragraph and primary action.", keys: ["quote"] },
      { id: "footer", title: "Footer", hint: "Navigation columns and the contact block. Phones and email come from Settings.", keys: ["footer"] },
    ],
    fields: [
      { key: "hero", label: "", type: "group", fields: [
        { key: "slides", label: "Banner slides", type: "objectList", itemLabel: "Slide", hint: "The panels of the opening banner, in order. Each holds for its own film or about 6.5 seconds; the rail at the foot of the banner advances them.", itemFields: [
          { key: "label", label: "Label", type: "text", hint: "Mono label above the headline, repeated on the slide rail." },
          { key: "titleLines", label: "Headline", type: "list", hint: "One line per row." },
          { key: "ctaLabel", label: "Button label", type: "text" },
          { key: "ctaHref", label: "Button link", type: "text", locale: false },
          { key: "image", label: "Photo", type: "image", wide: true, aspect: "16 / 9" },
          { key: "alt", label: "Photo alt text", type: "text", wide: true },
          { key: "video", label: "Film", type: "text", hint: "Optional MP4 path; it plays while the panel is on screen and sets how long the panel holds.", locale: false, wide: true },
          { key: "poster", label: "Film poster", type: "image", wide: true, aspect: "16 / 9" },
          { key: "position", label: "Photo focus", type: "text", hint: "object-position, e.g. 50% 45%.", locale: false },
        ] },
        { key: "image", label: "About reveal image", type: "image", wide: true, aspect: "5 / 6" },
        { key: "imageAlt", label: "About reveal alt text", type: "text", wide: true },
        { key: "newsKicker", label: "News kicker", type: "text" },
        { key: "newsTitle", label: "News card title", type: "text" },
        { key: "newsHref", label: "News card link", type: "text", locale: false },
        { key: "newsDownload", label: "Download filename", type: "text", hint: "Optional. Leave blank to open the link in the browser.", locale: false },
        { key: "newsImage", label: "News card image", type: "image", wide: true, aspect: "4 / 3" },
        { key: "newsAlt", label: "News card alt text", type: "text", wide: true },
      ] },

      { key: "about", label: "", type: "group", fields: [
        { key: "image", label: "About image", type: "image", wide: true, aspect: "5 / 6" },
        { key: "imageAlt", label: "Image alt text", type: "text", wide: true },
        { key: "intro", label: "Introduction", type: "textarea", rows: 3, wide: true },
        { key: "ctaLabel", label: "Button label", type: "text" },
        { key: "ctaHref", label: "Button link", type: "text", locale: false },
        { key: "titleSegments", label: "Core-business sentence", type: "objectList", itemLabel: "Segment", hint: "Each segment prints its text, then one of the drawn icons linked to a business page.", itemFields: [
          { key: "text", label: "Text", type: "text" },
          { key: "label", label: "Icon label", type: "text", hint: "Accessible name and tooltip." },
          { key: "icon", label: "Icon", type: "select", options: HOMEPAGE_ICONS, locale: false },
          { key: "href", label: "Link", type: "text", locale: false },
        ] },
        { key: "titleClosing", label: "Closing words", type: "text", hint: "Printed after the last segment, e.g. “across Cambodia.”" },
      ] },

      { key: "expertise", label: "", type: "group", fields: [
        { key: "kicker", label: "Kicker", type: "text" },
        { key: "lead", label: "Lead", type: "textarea", rows: 3, wide: true },
        { key: "scrollLabel", label: "Scroll label", type: "text" },
        { key: "titleLines", label: "Heading", type: "list" },
      ] },

      { key: "glance", label: "", type: "group", fields: [
        { key: "title", label: "Heading", type: "text", wide: true },
        { key: "stats", label: "Figures", type: "objectList", itemLabel: "Figure", itemFields: [
          { key: "value", label: "Value", type: "number", locale: false },
          { key: "suffix", label: "Suffix", type: "text", locale: false, hint: "e.g. +" },
          { key: "label", label: "Label", type: "text" },
          { key: "icon", label: "Icon", type: "select", options: HOMEPAGE_ICONS, locale: false },
        ] },
        { key: "partnersTitle", label: "Partners heading", type: "text", wide: true, hint: "The logo groups, their names and artwork are edited on Clients & partners." },
      ] },

      { key: "commitments", label: "", type: "group", fields: [
        { key: "label", label: "Section label", type: "text" },
        { key: "image", label: "Background photo", type: "image", wide: true, aspect: "16 / 9" },
        { key: "imageAlt", label: "Photo alt text", type: "text", wide: true },
        { key: "ctaLabel", label: "Button label", type: "text" },
        { key: "ctaHref", label: "Button link", type: "text", locale: false },
        { key: "items", label: "Commitments", type: "objectList", itemLabel: "Commitment", itemFields: [
          { key: "lines", label: "Title lines", type: "list" },
          { key: "text", label: "Statement", type: "textarea", rows: 3 },
        ] },
      ] },

      { key: "projects", label: "", type: "group", fields: [
        { key: "titleLines", label: "Heading", type: "list" },
        { key: "ctaLabel", label: "Button label", type: "text" },
        { key: "ctaHref", label: "Button link", type: "text", locale: false },
      ] },

      { key: "coverage", label: "", type: "group", fields: [
        { key: "titleLines", label: "Map headline", type: "list" },
        { key: "image", label: "Coverage page banner", type: "image", wide: true, aspect: "16 / 9" },
        { key: "imageAlt", label: "Coverage page banner alt text", type: "text", wide: true },
        { key: "intro", label: "Coverage page introduction", type: "textarea", rows: 4, wide: true },
        { key: "hint", label: "Click hint", type: "text" },
        { key: "story", label: "Story steps", type: "objectList", itemLabel: "Step", itemFields: [
          { key: "label", label: "Label", type: "text" },
          { key: "lead", label: "Line", type: "text" },
        ] },
        { key: "fleetNote", label: "Fleet note", type: "text" },
        { key: "credit", label: "Map credit", type: "text", wide: true },
      ] },

      { key: "why", label: "", type: "group", fields: [
        { key: "eyebrow", label: "Eyebrow", type: "text" },
        { key: "beliefs", label: "Beliefs", type: "objectList", itemLabel: "Belief", itemFields: [
          { key: "word", label: "Word", type: "text" },
          { key: "tag", label: "Tag", type: "text" },
        ] },
      ] },

      { key: "quote", label: "", type: "group", fields: [
        { key: "title", label: "Statement", type: "text", wide: true },
        { key: "text", label: "Paragraph", type: "textarea", rows: 4, wide: true },
        { key: "ctaLabel", label: "Button label", type: "text" },
        { key: "ctaHref", label: "Button link", type: "text", locale: false },
      ] },

      { key: "footer", label: "", type: "group", fields: [
        { key: "columns", label: "Navigation columns", type: "objectList", itemLabel: "Column", itemFields: [
          { key: "title", label: "Column title", type: "text" },
          { key: "links", label: "Links", type: "objectList", itemLabel: "Link", itemFields: [
            { key: "label", label: "Label", type: "text" },
            { key: "href", label: "Link", type: "text", locale: false, hint: "A page path such as /about, or # for the top of the page." },
          ] },
        ] },
        { key: "enquiryTitle", label: "Enquiry title", type: "text" },
        { key: "enquiryText", label: "Enquiry text", type: "textarea", rows: 3, wide: true },
        { key: "primaryLabel", label: "Primary button label", type: "text" },
        { key: "primaryHref", label: "Primary button link", type: "text", locale: false },
        { key: "callLabel", label: "Call button label", type: "text" },
        { key: "officeTitle", label: "Office heading", type: "text" },
        { key: "hotlinesLabel", label: "Hotlines label", type: "text" },
        { key: "socialLabel", label: "Social label", type: "text" },
        { key: "creditLabel", label: "Legal bar credit", type: "text" },
      ] },
    ],
  },

  partners: {
    type: "partners",
    label: "Clients & partners",
    singular: "Clients & partners",
    description: "The client, partner and supplier register shown on /partners, and the featured logos on the home page.",
    icon: "◎",
    titleKey: "title",
    slugKey: "slug",
    singleton: true,
    tabs: true,
    defaults: () => ({
      ...(JSON.parse(JSON.stringify(DEFAULT_PARTNERS)) as Record<string, unknown>),
      title: "Clients & partners",
      slug: "home",
    }),
    skipKm: ["title", "slug"],
    sections: [
      {
        id: "cover",
        title: "Cover and introduction",
        hint: "The page heading, introduction and the note above the profile download.",
        keys: ["kicker", "titleLines", "intro", "registerNote", "footnote"],
      },
      {
        id: "groups",
        title: "Register",
        hint: "Every organisation and individual, in the order they should appear. Featured entries also appear on the home page.",
        keys: ["groups"],
      },
    ],
    fields: [
      { key: "kicker", label: "Kicker", type: "text" },
      { key: "titleLines", label: "Heading", type: "list", hint: "One line per row." },
      { key: "intro", label: "Introduction", type: "textarea", rows: 4, wide: true },
      { key: "registerNote", label: "Register note", type: "textarea", rows: 2, wide: true, hint: "Sits beside the Corporate Profile download." },
      { key: "footnote", label: "Footnote", type: "textarea", rows: 2, wide: true },
      { key: "groups", label: "Groups", type: "objectList", itemLabel: "Group", hint: "The profile's three groups: government, contractors/clients and suppliers.", itemFields: [
        { key: "id", label: "Group id", type: "text", locale: false, hint: "Short key used by the filter and home-page order, e.g. government." },
        { key: "label", label: "Label", type: "text" },
        { key: "shortLabel", label: "Short label", type: "text", hint: "Used by the filter chips and the home-page grid." },
        { key: "tag", label: "Section tag", type: "text", hint: "Orange eyebrow above the /partners section title." },
        { key: "note", label: "Group note", type: "text" },
        { key: "items", label: "Names", type: "objectList", itemLabel: "Client / partner", itemFields: [
          { key: "name", label: "Name", type: "text" },
          { key: "logo", label: "Logo", type: "image", aspect: "16 / 9", locale: false, hint: "Optional; the name is shown as a wordmark when no logo is set." },
          { key: "featured", label: "Show on home page", type: "boolean", locale: false },
        ] },
      ] },
    ],
  },
};

export const contentTypes = Object.keys(SCHEMAS);

const NAV_ORDER = [
  "homepage",
  "about",
  "businesses",
  "projects",
  "fleet",
  "quality",
  "partners",
  "posts",
  "vacancies",
  "resources",
];

/** Ordered schemas shown in the admin sidebar and command palette. */
export const navSchemas: ContentSchema[] = NAV_ORDER
  .map((type) => SCHEMAS[type])
  .filter((schema): schema is ContentSchema => Boolean(schema) && !schema.hiddenFromNav);

export const slugifyTitle = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);

export const getField = (schema: ContentSchema, key: string) => schema.fields.find((field) => field.key === key);

export const readValue = (data: Record<string, unknown>, key: string) => data?.[key];

export const writeValue = (data: Record<string, unknown>, key: string, value: unknown) => ({
  ...data,
  [key]: value,
});
