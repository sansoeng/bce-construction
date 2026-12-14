// Project template for "Selected Project Experience" (BCE Website Development Recommendation, section 5). One shape
// fits piling, concrete supply, construction, slab works and fleet hire: the core facts and a captioned gallery are
// required; highlights, equipment, technical scope and outcome are optional and their blocks only render when present.
// No floor plans, renders or before/after sliders, since most BCE projects have none.
//
// SAMPLE CONTENT: every project below is illustrative (owners, figures, periods and captions included) and uses
// stand-in Unsplash photography. `sample: true` shows a "Sample content" tag on the page; replace each entry with real
// project records and delete the flag before launch.

import { registerContentType } from "./contentStore";

export type Category = "Ready-Mix Concrete" | "Piling" | "Construction" | "Concrete Slab Works" | "Truck & Equipment Rental";

export type Project = {
  slug: string;
  name: string;
  owner: string;
  location: string;
  period: string;
  category: Category;
  /** One or two sentences introducing the project. */
  summary: string;
  scope: string[];
  gallery: { image: string; caption: string }[];
  highlights?: { value: string; unit?: string; label: string; note?: string }[];
  equipment?: { name: string; count?: number }[];
  technical?: { label: string; value: string }[];
  outcome?: string;
  sample?: boolean;
};

export const photo = (id: string, w = 1600) =>
  !id || /^(\/|https?:\/\/|data:)/i.test(id) ? id : `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=72`;
export const projectHref = (slug: string) => `/project/${slug}`;

export const projects: Project[] = [
  {
    slug: "kampong-thom-bridge-foundations",
    sample: true,
    name: "Bridge Foundation Piling",
    owner: "Provincial public works authority",
    location: "Stueng Saen, Kampong Thom",
    period: "Feb 2024 – Sep 2024",
    category: "Piling",
    summary: "Reinforced concrete piles for a two-span river bridge on a provincial road, installed and tested by our own rigs and crews.",
    scope: ["Supply of reinforced concrete piles", "Pile installation at abutments and pier", "Pile cap concrete from our batching plant", "Load testing and as-built records"],
    gallery: [
      { image: "/Image/bce/projects/bridge-piling-01.webp", caption: "BCE mixer truck and boom pump positioned at the bridge pier foundation" },
      { image: "/Image/bce/projects/bridge-piling-02.webp", caption: "Bridge deck and abutment reinforcement steel installation" },
      { image: "/Image/bce/projects/bridge-piling-03.webp", caption: "Hydraulic piling rig and crew installing reinforced concrete piles" },
      { image: "/Image/bce/projects/bridge-piling-04.webp", caption: "Completed reinforced concrete river bridge piers and pile caps" },
    ],
    highlights: [
      { value: "64", label: "Piles installed", note: "Abutments and pier" },
      { value: "18", unit: "m", label: "Pile length", note: "Average per pile" },
      { value: "420", unit: "m³", label: "Concrete supplied", note: "Pile caps and deck" },
      { value: "7", unit: "mo", label: "Project period", note: "Feb – Sep 2024" },
    ],
    equipment: [{ name: "Piling rigs", count: 2 }, { name: "Mixer trucks", count: 4 }, { name: "Mobile crane", count: 1 }, { name: "Pump truck", count: 1 }],
    technical: [
      { label: "Pile type", value: "Precast RC square pile, 350 × 350 mm" },
      { label: "Concrete grade", value: "C35 piles, C30 pile caps" },
      { label: "Testing", value: "Static load test; cube strength at 7 and 28 days" },
    ],
    outcome: "Foundations were handed over ahead of the rainy season, so deck works could begin without delay.",
  },
  {
    slug: "poipet-logistics-warehouse",
    sample: true,
    name: "Logistics Warehouse Floor Slab",
    owner: "Private logistics developer",
    location: "Poipet, Banteay Meanchey",
    period: "Jun 2024 – Dec 2024",
    category: "Concrete Slab Works",
    summary: "A heavy-duty ground-bearing slab for a cross-border logistics warehouse, poured in planned bays and finished for racking and forklift traffic.",
    scope: ["Sub-base preparation and compaction", "Ready-mix supply from BTB plants", "Slab placement in planned pour bays", "Power-float finish and saw-cut joints"],
    gallery: [
      { image: "/Image/bce/projects/warehouse-slab-01.webp", caption: "Logistics warehouse steel frame with reinforced floor slab mesh and boom pump" },
      { image: "/Image/bce/projects/warehouse-slab-02.webp", caption: "Continuous ready-mix placement and leveling across planned warehouse floor bays" },
      { image: "/Image/bce/projects/warehouse-slab-03.webp", caption: "Concrete slab finishing and screeding along the warehouse bay" },
      { image: "/Image/bce/projects/warehouse-slab-04.webp", caption: "Heavy-duty interior warehouse floor slab placement under high-bay roof" },
    ],
    highlights: [
      { value: "12,400", unit: "m²", label: "Slab area", note: "Single warehouse floor" },
      { value: "2,600", unit: "m³", label: "Concrete placed", note: "C30 ready-mix" },
      { value: "22", label: "Pour bays", note: "Day pours" },
      { value: "200", unit: "mm", label: "Slab thickness", note: "Mesh reinforced" },
    ],
    equipment: [{ name: "Pump trucks", count: 2 }, { name: "Mixer trucks", count: 8 }, { name: "Power trowels", count: 4 }, { name: "Vibratory roller", count: 1 }],
    technical: [
      { label: "Concrete", value: "C30, slump 100 ± 25 mm" },
      { label: "Finish", value: "Power-floated with dry-shake hardener" },
      { label: "Joints", value: "Saw-cut at 6 m centres, sealed" },
    ],
    outcome: "The floor was ready for racking installation two weeks ahead of the tenant's fit-out.",
  },
  {
    slug: "siem-reap-commercial-ready-mix",
    sample: true,
    name: "Commercial Complex Ready-Mix Supply",
    owner: "Private commercial developer",
    location: "Siem Reap City",
    period: "Jan 2023 – Mar 2024",
    category: "Ready-Mix Concrete",
    summary: "Continuous ready-mix supply for a four-storey commercial complex, scheduled around the contractor's pour programme.",
    scope: ["Mix designs for foundations, columns and slabs", "Scheduled delivery from plant to site", "Pumping for upper-floor slabs", "Slump and cube testing on every pour"],
    gallery: [
      { image: "/Image/bce/projects/commercial-rmc-01.webp", caption: "Commercial complex ready-mix slab placement and finishing crew" },
      { image: "/Image/bce/projects/commercial-rmc-02.webp", caption: "Boom pump and mixer truck staged for continuous commercial delivery" },
      { image: "/Image/bce/projects/commercial-rmc-03.webp", caption: "Reinforced commercial floor preparation and pumped concrete pour" },
      { image: "/Image/bce/projects/commercial-rmc-04.webp", caption: "On-site slump test and compressive cube quality verification by BCE QC team" },
    ],
    highlights: [
      { value: "6,800", unit: "m³", label: "Concrete supplied", note: "Over 15 months" },
      { value: "4", label: "Mix designs", note: "C25 to C35" },
      { value: "1,100", label: "Truck deliveries", note: "Scheduled call-offs" },
      { value: "100", unit: "%", label: "Pours tested", note: "Slump and cubes" },
    ],
    equipment: [{ name: "Mixer trucks", count: 10 }, { name: "Pump trucks", count: 2 }],
    technical: [
      { label: "Grades", value: "C25 slabs, C30 columns, C35 foundations" },
      { label: "Quality control", value: "Slump at discharge; 6 cubes per 50 m³" },
    ],
  },
  {
    slug: "battambang-provincial-road",
    sample: true,
    name: "Provincial Road Rehabilitation",
    owner: "Provincial administration",
    location: "Battambang Province",
    period: "Nov 2023 – May 2024",
    category: "Construction",
    summary: "Rehabilitation of a provincial road link, including sub-base works, drainage and a new asphalt wearing course.",
    scope: ["Earthworks and sub-base", "Culverts and roadside drainage", "Asphalt paving and compaction", "Road markings and handover"],
    gallery: [
      { image: "/Image/bce/projects/provincial-road-01.webp", caption: "BCE mixer truck and crew pouring provincial concrete carriageway" },
      { image: "/Image/bce/projects/provincial-road-02.webp", caption: "Concrete culvert installation and roadside drainage structure" },
      { image: "/Image/bce/projects/provincial-road-03.webp", caption: "Continuous provincial concrete road paving and finishing" },
    ],
    highlights: [
      { value: "8.5", unit: "km", label: "Road length", note: "Single carriageway" },
      { value: "7", unit: "m", label: "Carriageway width", note: "Plus shoulders" },
      { value: "14", label: "Culverts installed", note: "Box and pipe" },
    ],
    outcome: "The upgraded link shortened the journey to the district market and keeps traffic moving through the wet season.",
  },
  {
    slug: "phnom-penh-tower-foundations",
    sample: true,
    name: "Mixed-Use Tower Foundations",
    owner: "Private developer",
    location: "Chamkar Mon, Phnom Penh",
    period: "Aug 2024 – Apr 2025",
    category: "Piling",
    summary: "Bored piles and a raft foundation for a mixed-use tower, with reinforcement, concrete and testing delivered by one team.",
    scope: ["Bored cast-in-place piles", "Reinforcement cages fabricated on site", "Continuous raft foundation pour", "Integrity and load testing"],
    gallery: [
      { image: "/Image/bce/projects/tower-foundations-01.webp", caption: "Aerial view of deep foundation excavation and reinforced pile cap grid" },
      { image: "/Image/bce/projects/tower-foundations-02.webp", caption: "Heavy structural reinforcement and elevated boom pump placement" },
      { image: "/Image/bce/projects/tower-foundations-03.webp", caption: "Continuous high-volume monolithic concrete placement on multi-storey tower" },
      { image: "/Image/bce/projects/tower-foundations-04.webp", caption: "Structural concrete deck leveled and cured for superstructure works" },
    ],
    highlights: [
      { value: "120", label: "Bored piles", note: "800 and 1,000 mm" },
      { value: "32", unit: "m", label: "Pile depth", note: "Below cut-off" },
      { value: "1,850", unit: "m³", label: "Raft pour", note: "Single continuous pour" },
      { value: "9", unit: "mo", label: "Project period", note: "Aug 2024 – Apr 2025" },
    ],
    equipment: [{ name: "Piling rigs", count: 3 }, { name: "Crawler crane", count: 1 }, { name: "Mixer trucks", count: 12 }, { name: "Pump trucks", count: 2 }],
    technical: [
      { label: "Piles", value: "Bored cast-in-place, Ø 800 and 1,000 mm" },
      { label: "Concrete grade", value: "C40 raft, C35 piles" },
      { label: "Raft", value: "2.2 m thick, poured continuously over 26 hours" },
    ],
    outcome: "The raft was completed in a single pour with no cold joints, keeping the superstructure programme on track.",
  },
  {
    slug: "sihanoukville-fleet-hire",
    sample: true,
    name: "Pump & Mixer Fleet Hire",
    owner: "Main contractor, hotel development",
    location: "Preah Sihanouk",
    period: "Mar 2025 – Oct 2025",
    category: "Truck & Equipment Rental",
    summary: "Concrete pump and mixer trucks hired with operators to a main contractor for structural pours on a coastal hotel.",
    scope: ["Pump trucks with experienced operators", "Mixer trucks on daily call-off", "On-site maintenance and refuelling", "Daily equipment reports"],
    gallery: [
      { image: "/Image/bce/projects/fleet-hire-01.webp", caption: "BCE fleet of 41 mixer trucks lined up and ready for GPS-scheduled dispatch" },
      { image: "/Image/bce/projects/fleet-hire-02.webp", caption: "Extended boom pump truck mobilized for high-reach structural pour" },
      { image: "/Image/bce/projects/fleet-hire-03.webp", caption: "BCE certified operators and PPE-equipped crew managing pumped delivery" },
    ],
    equipment: [{ name: "Pump trucks", count: 3 }, { name: "Mixer trucks", count: 6 }],
  },
];

export const findProject = (slug: string) => projects.find((p) => p.slug === slug);

registerContentType(
  "projects",
  (items) => {
    projects.length = 0;
    projects.push(...(items as Project[]));
  },
  projects,
);
