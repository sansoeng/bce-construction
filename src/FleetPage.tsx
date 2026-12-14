import { siteSettings } from "./siteSettings"
import { useRef, useState } from "react"
import SiteHeader from "./SiteHeader"
import Footer from "./Footer"
import FluidCursor from "./FluidCursor"
import QuoteCta from "./QuoteCta"
import Lightbox from "./Lightbox"
import { useMediaReveal, usePageSetup } from "./usePageSetup"
import { CardSlider, LabelCopy, ParallaxHero, useScrollParallax } from "./ServiceBlocks"
import { quality } from "./quality"
import { translate } from "./i18n"
import FleetFigures from "./FleetFigures"
import StickyValues from "./StickyValues"

// Equipment & fleet (/fleet), the standalone page the Recommendation's sitemap asks for: what BCE owns, how many, what
// each machine is for, and how to hire it. Every figure comes from quality.ts (the Quality page's own document) so the
// two pages cannot disagree. No rates and no per-machine availability are published — the quotation is per project.
//
// The page follows the same Olympic-style blocks as Quality & HSE and Coverage: the parallax cover, a labelled
// introduction with an on-page index, one ink band carrying the key figures in the project-highlights grid, the plant
// as a photo beside the corporate profile's numbered machine cards, and the closing quotation band.

const phones = siteSettings.contact.phones
const tel = (n: string) => `tel:+855${n.replace(/\s/g, "").slice(1)}`
const pad = (n: number) => String(n).padStart(2, "0")

const TOPICS = [
  ["fleet-inventory", "What we own"],
  ["fleet-jobs", "Fleet by job"],
  ["fleet-maintenance", "Maintenance & operators"],
  ["fleet-gallery", "Fleet gallery"],
] as const

const LEGACY_FLEET_MAP: Record<string, string> = {
  "/Image/bce/fleet/01-batching.jpg": "/Image/bce/site/biz-ready-mix.webp",
  "/Image/bce/fleet/03-mixer.jpg": "/Image/bce/site/bd-rental-mixer.webp",
  "/Image/bce/fleet/02-pump.jpg": "/Image/bce/site/fleet-pump.webp",
  "/Image/bce/fleet/04-loader.jpg": "/Image/bce/site/fleet-loader.webp",
  "/Image/bce/fleet/05-piling.jpg": "/Image/bce/site/fleet-piling.webp",
  "/Image/bce/fleet/06-crane-truck.jpg": "/Image/bce/site/fleet-crane-truck.webp",
  "/Image/bce/fleet/07-tower-crane.jpg": "/Image/bce/site/fleet-tower-crane.webp",
  "/Image/bce/fleet/09-lift.jpg": "/Image/bce/site/fleet-lift.webp",
  "/Image/bce/fleet/08-lab.jpg": "/Image/bce/site/milestone-2023.webp",
}

const EXTRA_FLEET_GALLERY = [
  {
    title: "Dump trucks",
    subtitle: "Earthworks, aggregates and site haulage",
    image: "/Image/bce/site/fleet-dump-truck.webp",
  },
  {
    title: "Material transport trucks",
    subtitle: "Steel, formwork and site supply delivery",
    image: "/Image/bce/site/fleet-transport-truck.webp",
  },
  {
    title: "Overhead gantry cranes",
    subtitle: "Precast RC pile yard handling and loading",
    image: "/Image/bce/site/fleet-gantry-crane.webp",
  },
  {
    title: "Excavator pile drivers",
    subtitle: "Hydraulic excavator rigs for foundation piling",
    image: "/Image/bce/site/fleet-excavator-piler.webp",
  },
  {
    title: "Industrial power generators",
    subtitle: "Continuous backup power for plants and sites",
    image: "/Image/bce/site/fleet-generator.webp",
  },
  {
    title: "Site dispatch & support vehicles",
    subtitle: "Engineering supervision and rapid site coordination",
    image: "/Image/bce/site/fleet-support-pickup.webp",
  },
] as const

const FLEET_PHOTOS = [
  "/Image/bce/site/biz-ready-mix.webp",
  "/Image/bce/site/bd-rental-mixer.webp",
  "/Image/bce/site/fleet-pump.webp",
  "/Image/bce/site/fleet-loader.webp",
  "/Image/bce/site/fleet-piling.webp",
  "/Image/bce/site/fleet-crane-truck.webp",
  "/Image/bce/site/fleet-tower-crane.webp",
  "/Image/bce/site/fleet-lift.webp",
] as const

export default function FleetPage() {
  usePageSetup(
    "Fleet & Equipment Hire in Cambodia | BCE",
    "BCE's own plant and fleet: batching plants, mixer trucks, pump trucks and piling rigs, maintained in-house and mobilised from Battambang for hire across Cambodia.",
  )
  const rootRef = useRef<HTMLElement>(null)
  useMediaReveal(rootRef)
  useScrollParallax(rootRef)

  const fleet = quality.fleet
  const jobs = fleet.jobs
  const [lightbox, setLightbox] = useState<number | null>(null)
  const galleryLabel = fleet.galleryLabel || translate("Fleet gallery")
  const galleryTitle = fleet.galleryTitle || translate("Every machine in our fleet.")
  const galleryLead =
    fleet.galleryLead ||
    translate("Owned, operated and maintained in-house across 13 provinces and Phnom Penh.")
  const baseGalleryItems = (
    fleet.galleryItems && fleet.galleryItems.length > 0
      ? fleet.galleryItems
      : [
          ...fleet.rows.map((row, index) => ({
            title: row.label,
            subtitle: `${row.value}${row.note && !row.value.includes(row.note) ? ` · ${row.note}` : ""}`,
            image: row.image || FLEET_PHOTOS[index] || "/Image/bce/site/biz-ready-mix.webp",
          })),
          {
            title: translate("Laboratory testing"),
            subtitle: translate("Slump, compressive strength and material testing"),
            image: "/Image/bce/site/milestone-2023.webp",
          },
        ]
  ).map((item) => ({
    ...item,
    image: LEGACY_FLEET_MAP[item.image] ?? item.image,
  }))
  const existingTitles = new Set(baseGalleryItems.map((item) => item.title.toLowerCase()))
  const galleryItems = [
    ...baseGalleryItems,
    ...EXTRA_FLEET_GALLERY.filter((item) => !existingTitles.has(item.title.toLowerCase())).map((item) => ({
      title: translate(item.title),
      subtitle: translate(item.subtitle),
      image: item.image,
    })),
  ]

  return (
    <main
      ref={rootRef}
      className="ol-page relative z-[1] overflow-x-clip bg-white text-[#111]"
    >
      <SiteHeader phones={phones} tel={tel} base="/" />

      <ParallaxHero
        label={fleet.kicker}
        headerTitle="Equipment & fleet"
        title={fleet.title}
        image={fleet.image === "/Image/bce/about-zoom-boom-pumps.webp" ? "/Image/bce/site/fleet-hero.webp" : fleet.image}
        alt={fleet.imageAlt}
      />

      <div className="ol-page-body">
        <div className="fl-dark">
          {/* Fleet overview as the other inner pages, on the ink ground so it runs straight into the figures band. */}
          <LabelCopy
            label="Fleet overview"
            className="ol-head qx-intro fl-intro"
            after={
              <>
                <p className="fl-intro-note">{fleet.note}</p>
                <ul className="ol-topics" aria-label="On this page">
                  {TOPICS.map(([id, label], i) => (
                    <li key={id}>
                      <a href={`#${id}`}>
                        <span>{pad(i + 1)}</span>
                        {label}
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            }
          >
            {fleet.copy[0]}
          </LabelCopy>

          {/* What we own, in numbers: the title and copy on the left, every count in the project-highlights grid on
              the right. The band is shared with Truck & Equipment Rental, so both read the same figures. */}
          <FleetFigures
            id="fleet-inventory"
            headingId="fl-figures"
            headerTitle="What we own"
            label={fleet.figuresLabel}
            title={fleet.figuresTitle}
          />
        </div>

        {/* Fleet by job, as the HSE commitment on Quality & HSE (src/StickyValues.tsx): the screen sticks, one kind of
            work at a time beside a photo column, each job's photo wiping up over the last as its title and key services
            rise in. The label carries only the tag, the job title and its key services — no standing introduction or
            per-job copy, so the checklist is the content of the card. The counts stay in the ink band above. */}
        <StickyValues
          id="fleet-jobs"
          label={fleet.jobsLabel}
          heading={fleet.jobsTitle}
          items={jobs.map((job) => ({
            title: job.title,
            image: job.image,
            alt: job.imageAlt,
            bullets: job.bullets,
            bulletsLabel: "Key services",
          }))}
        />

        {/* Maintenance, operators and mobilisation, matching Technical capabilities' card carousel. */}
        <section
          id="fleet-maintenance"
          data-header-title={fleet.maintenanceTitle}
          aria-labelledby="fl-maintenance"
          className="ol-onboard fl-maintenance"
        >
          <div className="ol-onboard-header">
            <p data-split="content" className="ol-label">
              {fleet.maintenanceLabel}
            </p>
            <h2 id="fl-maintenance" data-split className="ol-onboard-heading">
              {fleet.maintenanceTitle}
            </h2>
          </div>
          <CardSlider items={fleet.maintenance} label={fleet.maintenanceTitle} />
        </section>

        {/* Fleet gallery: 3-column 4:3 visual showcase of every owned machine and test unit, opening in the Lightbox. */}
        <section
          id="fleet-gallery"
          data-header-title={galleryLabel}
          aria-labelledby="fl-gallery-title"
          className="ol-solutions fl-gallery"
        >
          <div className="ol-solutions-head">
            <p data-split="content" className="ol-label">{galleryLabel}</p>
            <h2 id="fl-gallery-title" data-split className="ol-solutions-title">
              {galleryTitle}
            </h2>
            <p data-split="content" className="ol-solutions-lead">
              {galleryLead}
            </p>
          </div>
          <ul className="ol-solutions-grid">
            {galleryItems.map((item, index) => (
              <li key={item.title} data-reveal className="ol-solution">
                <button
                  type="button"
                  onClick={() => setLightbox(index)}
                  className="fl-gallery-btn"
                  aria-label={`${item.title} — ${item.subtitle}`}
                >
                  <div className="ol-solution-media">
                    <img src={item.image} alt={item.title} loading="lazy" />
                  </div>
                </button>
                <h3 className="ol-solution-title">{item.title}</h3>
                <p className="ol-solution-text">{item.subtitle}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <Lightbox
        items={galleryItems.map((item) => ({ image: item.image, caption: `${item.title} — ${item.subtitle}` }))}
        index={lightbox}
        onIndex={setLightbox}
        onClose={() => setLightbox(null)}
      />

      <QuoteCta href={fleet.ctaHref} />
      <Footer phones={phones} tel={tel} base="/" />
      <FluidCursor />
    </main>
  )
}
