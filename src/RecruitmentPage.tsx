import { siteSettings } from "./siteSettings";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import SiteHeader from "./SiteHeader";
import Footer from "./Footer";
import FluidCursor from "./FluidCursor";
import { usePageSetup } from "./usePageSetup";
import { translate } from "./i18n";
import { applyPageSeo } from "./seo";
import { VACANCIES, type Vacancy } from "./careersData";
import StickyValues, { type StickyItem } from "./StickyValues";
import { ParallaxHero, useScrollParallax } from "./ServiceBlocks";
import ArrowButton from "./ArrowButton";
import { unsplash } from "./company";
import { transitionView } from "./pageTransition";
import ApplyForm from "./ApplyForm";
import { FilterBar, type FilterFacet, type FilterSelection } from "./FilterBar";
import { Search } from "lucide-react";
import "./filter.css";

// Careers after olympic.no/career-crew: the shared ParallaxHero cover (a full-height photo whose title drifts on
// scroll, as Our Businesses), a label-with-copy standfirst, a hairline-free board of open roles with an
// offshore/onshore-style switch, a split "life on site / life in the plant" divider, and a full-bleed "one team" media
// block. The job view keeps their job page's oversized title, share rail, metadata table and description, closing on
// the application form alone, without the cover photo or company standfirst. Typography stays BCE's TT Commons family throughout; the palette, scale and
// spacing follow the reference.

const phones = siteSettings.contact.phones;
const tel = (n: string) => `tel:+855${n.replace(/\s/g, "").slice(1)}`;
const HR_EMAIL = "bce.hr.1990@gmail.com";

const cultureItems: StickyItem[] = [
  {
    title: "Modern equipment and in-house laboratory",
    text: "Work alongside advanced computerized Sicoma batching plants, digital DYE-2000 compression testing machines, 41 mixer trucks and 8 pump trucks.",
    image: unsplash("/Image/bce/site/milestone-2018.webp", 1800),
    alt: "BCE batching plant operator monitoring automated concrete production controls",
  },
  {
    title: "Safety-first culture and complete protection",
    text: "Rigorous HSE protocols, certified PPE personal protective equipment, structured site safety briefings, and comprehensive accident insurance for all personnel.",
    image: unsplash("/Image/bce/site/value-safety.webp", 1800),
    alt: "BCE engineers and supervisors in hardhats and high-visibility vests on site",
  },
  {
    title: "30+ years of operational stability and growth",
    text: "Established in 1995, BCE offers dependable long-term employment, engineering mentorship, clear career advancement pathways, and skills certification.",
    image: unsplash("/Image/bce/site/hero-piling-2026.webp", 1800),
    alt: "BCE piling rigs installing reinforced concrete piles on a foundation site",
  },
  {
    title: "Inclusive teamwork and competitive compensation",
    text: "Market-leading compensation, full overtime pay, performance pour dispatch incentives, and daily per diem allowances for provincial deployments.",
    image: unsplash("/Image/bce/site/value-partnership.webp", 1800),
    alt: "BCE engineering and concrete placing teams working together on a bridge deck",
  },
];

const INK = "#111";
const PAPER = "#F8F8F9";
const ACCENT = "#FB290E";
const pad = (n: number) => String(n).padStart(2, "0");

type Group = "Battambang" | "On site";
const LOCATION_OPTIONS: Group[] = ["Battambang", "On site"];

const groupOf = (v: Vacancy): Exclude<Group, "All roles"> =>
  v.location.toLowerCase().includes("site deployment") ? "On site" : "Battambang";

// Vacancies close automatically at the end of their deadline. The admin can extend or replace the date to reopen one.
const isOpen = (v: Vacancy) => {
  const deadline = Date.parse(v.deadline);
  return Number.isNaN(deadline) || deadline + 86_400_000 > Date.now();
};

const mailtoFor = (title: string) => {
  const subject = encodeURIComponent(`Job Application - ${title}`);
  const body = encodeURIComponent(
    `Dear BCE Recruitment Team,\n\nI am writing to express my interest in the position of ${title} at Battambang Construction and Engineering, Co., Ltd. (BCE).\n\nPlease find my CV, relevant licenses, and academic certificates attached.\n\nFull Name: \nPhone Number: \nCurrent Location: \nAvailable Start Date: \n\nThank you for your consideration.\n`,
  );
  return `mailto:${HR_EMAIL}?subject=${subject}&body=${body}`;
};

const shareUrl = (network: "facebook" | "linkedin" | "telegram", url: string, title: string) => {
  const u = encodeURIComponent(url);
  if (network === "facebook") return `https://www.facebook.com/sharer/sharer.php?u=${u}`;
  if (network === "linkedin") return `https://www.linkedin.com/sharing/share-offsite/?url=${u}`;
  return `https://t.me/share/url?url=${u}&text=${encodeURIComponent(title)}`;
};

function Kicker({
  children,
  className = "",
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      style={style}
      className={`block font-mono text-[14px] uppercase leading-[1.6] tracking-[0.02em] ${className}`}
    >
      {children}
    </span>
  );
}

function ArrowRight({ className = "size-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 14 10"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <path d="M.9 5h11.6M8.2 1l4 4-4 4" />
    </svg>
  );
}

const ShareIcon = ({ network }: { network: "facebook" | "linkedin" | "telegram" }) => {
  if (network === "facebook") {
    return (
      <svg viewBox="0 0 24 24" className="size-3.5" fill="currentColor" aria-hidden>
        <path d="M13.5 21v-7h2.4l.4-3h-2.8V9.2c0-.9.3-1.5 1.6-1.5H16.4V5.1c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4V11H7.5v3H10v7h3.5z" />
      </svg>
    );
  }
  if (network === "linkedin") {
    return (
      <svg viewBox="0 0 24 24" className="size-3.5" fill="currentColor" aria-hidden>
        <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9h4v12H3V9zm6.5 0h3.8v1.7h.1c.5-1 1.8-2 3.7-2 4 0 4.7 2.6 4.7 5.9V21h-4v-5.6c0-1.3 0-3-1.9-3s-2.2 1.5-2.2 3V21h-4V9z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="size-3.5" fill="currentColor" aria-hidden>
      <path d="M21.9 4.3 18.7 20c-.2 1.1-.9 1.4-1.8.9l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.4-5 9.2-8.3c.4-.4-.1-.6-.6-.2L6.2 13.9l-4.8-1.5c-1-.3-1-1 .2-1.5L20.4 2.8c.9-.3 1.7.2 1.5 1.5z" />
    </svg>
  );
};

// One step of the job page, after the quote page's numbered steps: the title holds the left column, the content sits in
// a grey panel on the right. It keeps the two pages on the same rhythm.
function JobStep({ n, title, children, underTitle }: { n: number; title: string; children: ReactNode; underTitle?: ReactNode }) {
  return (
    <section className="grid gap-y-8 pt-20 md:grid-cols-12 md:gap-x-5 md:pt-32">
      <div className="md:col-span-5">
        <p className="text-[.95rem] text-black/45">{pad(n)}</p>
        <h2 data-split className="pd-h2 job-step-title mt-4">{title}</h2>
        {underTitle}
      </div>
      <div className="md:col-span-7 md:col-start-6 lg:col-span-6 lg:col-start-7">{children}</div>
    </section>
  );
}

export default function RecruitmentPage() {
  usePageSetup("Construction Jobs in Battambang | BCE Careers");
  const rootRef = useRef<HTMLElement>(null);
  useScrollParallax(rootRef);

  // Deep link: ?recruitment&job=<slug>
  const [selectedJobId, setSelectedJobId] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return new URLSearchParams(window.location.search).get("job");
  });

  const [search, setSearch] = useState("");
  const [selection, setSelection] = useState<FilterSelection>({ department: [], location: [] });
  const shareHref = typeof window !== "undefined" ? window.location.href : "";

  useEffect(() => {
    const handlePopState = () => {
      setSelectedJobId(new URLSearchParams(window.location.search).get("job"));
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Closed roles stay in the board, marked "Closed", so the archive still tells the whole story.
  const vacancies = [...VACANCIES].sort(
    (a, b) => Number(isOpen(b)) - Number(isOpen(a)) || Date.parse(a.deadline) - Date.parse(b.deadline),
  );
  const currentJob = vacancies.find((v) => v.id === selectedJobId) ?? null;
  const currentOpen = currentJob ? isOpen(currentJob) : false;

  useEffect(() => {
    applyPageSeo(currentJob ? `${currentJob.title} | BCE Careers` : translate("Construction Jobs in Battambang | BCE Careers"));
  }, [currentJob]);

  // Jump to the top of the new view once it has rendered. Scrolling before React commits left the job page at the
  // list's scroll offset (landing mid-page), and Lenis ignores scrollTo while locked unless forced.
  const scrollTop = () => {
    const lenis = (
      window as unknown as {
        __lenis?: { scrollTo: (target: number, opts?: { immediate?: boolean; force?: boolean }) => void } | null;
      }
    ).__lenis;
    window.scrollTo(0, 0);
    lenis?.scrollTo(0, { immediate: true, force: true });
  };
  const pendingTop = useRef(false);
  useLayoutEffect(() => {
    if (!pendingTop.current) return;
    pendingTop.current = false;
    scrollTop();
    const raf = requestAnimationFrame(scrollTop);
    return () => cancelAnimationFrame(raf);
  }, [selectedJobId]);

  const selectJob = (id: string) =>
    transitionView(() => {
      pendingTop.current = true;
      setSelectedJobId(id);
      const url = new URL(window.location.href);
      url.searchParams.set("job", id);
      window.history.pushState(null, "", url.toString());
    });

  const backToList = () =>
    transitionView(() => {
      pendingTop.current = true;
      setSelectedJobId(null);
      const url = new URL(window.location.href);
      url.searchParams.delete("job");
      window.history.pushState(null, "", url.toString());
    });

  const facets = useMemo<FilterFacet[]>(() => {
    const departments = [...new Set(vacancies.map((v) => v.department))];
    return [
      {
        key: "department",
        label: "Department",
        options: departments.map((department) => ({
          value: department,
          label: department,
          count: vacancies.filter((v) => v.department === department).length,
        })),
      },
      {
        key: "location",
        label: "Location",
        options: LOCATION_OPTIONS.map((location) => ({
          value: location,
          label: location,
          count: vacancies.filter((v) => groupOf(v) === location).length,
        })),
      },
    ];
  }, [vacancies]);

  const toggleValue = (key: string, value: string) =>
    setSelection((current) => {
      const chosen = current[key] ?? [];
      return { ...current, [key]: chosen.includes(value) ? chosen.filter((x) => x !== value) : [...chosen, value] };
    });
  const clearFacet = (key: string) => setSelection((current) => ({ ...current, [key]: [] }));
  const clearFilters = () => {
    setSelection({ department: [], location: [] });
    setSearch("");
  };

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const departments = selection.department ?? [];
    const locations = selection.location ?? [];
    return vacancies.filter((v) => {
      const matchesSearch =
        !query || `${v.title} ${v.department} ${v.location} ${v.type}`.toLowerCase().includes(query);
      const matchesDepartment = departments.length === 0 || departments.includes(v.department);
      const matchesLocation = locations.length === 0 || locations.includes(groupOf(v));
      return matchesSearch && matchesDepartment && matchesLocation;
    });
  }, [vacancies, search, selection]);

  return (
    <>
      <SiteHeader phones={phones} tel={tel} base="/" />
      <main ref={rootRef} className="career-page bg-white text-[#111]">
        {currentJob ? (
          /* =====================================================================
              JOB VIEW
             ===================================================================== */
          <article className="pb-24 md:pb-36">
            <div className="site-shell pt-24 sm:pt-28 md:pt-36">
              <button
                type="button"
                onClick={backToList}
                className="group inline-flex items-center gap-2.5 font-mono text-[14px] uppercase tracking-[0.02em] text-[#111]/50 transition-colors hover:text-[#111]"
              >
                <span className="transition-transform duration-300 group-hover:-translate-x-1" aria-hidden>
                  ←
                </span>
                All positions
              </button>

              <p data-split="content" className="mt-16 font-mono text-[14px] uppercase leading-[1.6] tracking-[0.02em] text-[#FB290E] md:mt-24">
                Become a builder
              </p>
              <h1 data-split className="pd-title mt-6 max-w-[72rem] uppercase">
                {currentJob.title}
              </h1>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
                {currentOpen ? (
                  <ArrowButton href={mailtoFor(currentJob.title)} label="Apply by Email" />
                ) : (
                  <span className="inline-flex h-11 items-center rounded-[4px] bg-[#E6E7E9] px-5 font-mono text-[12px] uppercase tracking-[0.06em] text-[#111]/55">
                    {translate("Closed")}
                  </span>
                )}
                <div className="flex items-center gap-2">
                  <span className="mr-1 font-mono text-[11px] uppercase tracking-[0.06em] text-[#111]/40">Share</span>
                  {(["facebook", "linkedin", "telegram"] as const).map((network) => (
                    <a
                      key={network}
                      href={shareUrl(network, shareHref, currentJob.title)}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Share on ${network}`}
                      className="flex size-8 items-center justify-center rounded-[3px] border border-[#111]/15 text-[#111]/60 transition-colors hover:border-[#111] hover:text-[#111] hover:opacity-100"
                    >
                      <ShareIcon network={network} />
                    </a>
                  ))}
                </div>
              </div>

              <div>
                <JobStep n={1} title={translate("Job details")}>
                  <div className="qf-panel">
                    <ul className="space-y-3 text-[16px] leading-[1.7] text-black/70">
                      <li className="flex gap-3">
                        <span className="mt-[11px] size-1 shrink-0 rounded-full bg-[#111]/60" aria-hidden />
                        <span>
                          <span className="text-black/45">{translate("Department")}:</span>{" "}
                          {translate(currentJob.department)}
                        </span>
                      </li>
                      <li className="flex gap-3">
                        <span className="mt-[11px] size-1 shrink-0 rounded-full bg-[#111]/60" aria-hidden />
                        <span>
                          <span className="text-black/45">{translate("Location")}:</span>{" "}
                          {translate(groupOf(currentJob) === "On site" ? "On site across Cambodia" : "Battambang")}
                        </span>
                      </li>
                      <li className="flex gap-3">
                        <span className="mt-[11px] size-1 shrink-0 rounded-full bg-[#111]/60" aria-hidden />
                        <span>
                          <span className="text-black/45">{translate("Employment type")}:</span>{" "}
                          {translate(currentJob.type)}
                        </span>
                      </li>
                    </ul>

                    <div className="mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-[#111]/10 pt-5">
                      <span className="size-1.5 shrink-0 self-center rounded-full bg-[#FB290E]" aria-hidden />
                      <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#FB290E]">
                        {translate("Applications close")}
                      </span>
                      <span className="text-[20px] font-medium leading-tight text-[#111]">
                        {translate(currentJob.deadline)}
                      </span>
                    </div>
                  </div>
                </JobStep>

                <JobStep n={2} title={translate("The role")}>
                  <div className="qf-panel">
                    <p className="text-[16px] leading-[1.7] text-black/70">{currentJob.overview}</p>
                  </div>
                </JobStep>

                <JobStep n={3} title={translate("What you’ll be doing")}>
                  <div className="qf-panel">
                    <ul className="space-y-3 text-[16px] leading-[1.7] text-black/70">
                      {currentJob.duties.map((duty) => (
                        <li key={duty} className="flex gap-3">
                          <span className="mt-[11px] size-1 shrink-0 rounded-full bg-[#111]/60" aria-hidden />
                          <span>{duty}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </JobStep>

                <JobStep n={4} title={translate("What you’ll need")}>
                  <div className="qf-panel">
                    <ul className="space-y-3 text-[16px] leading-[1.7] text-black/70">
                      {currentJob.qualifications.map((qual) => (
                        <li key={qual} className="flex gap-3">
                          <span className="mt-[11px] size-1 shrink-0 rounded-full bg-[#111]/60" aria-hidden />
                          <span>{qual}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </JobStep>

                <JobStep n={5} title={translate("Compensation & benefits")}>
                  <div className="qf-panel">
                    <div className="grid gap-8 sm:grid-cols-2">
                      {[
                        [
                          "Competitive compensation",
                          "Market-leading base salary, full overtime pay and performance pour-dispatch incentives.",
                        ],
                        [
                          "Safety and insurance",
                          "Certified PPE, HSE training on site and comprehensive accident insurance for every employee.",
                        ],
                        [
                          "Accommodation and per diem",
                          "Company accommodation and a daily per diem on all provincial site deployments.",
                        ],
                        [
                          "Hands-on training",
                          "Direct training on computerized batching and laboratory testing procedures.",
                        ],
                      ].map(([title, text]) => (
                        <div key={title}>
                          <h3 className="text-[16px] font-medium leading-snug">{title}</h3>
                          <p className="mt-1 text-[16px] leading-[1.6] text-[#111]/55">{text}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </JobStep>

                <JobStep
                  n={6}
                  title={translate(currentOpen ? "Apply for this role" : "This role is closed")}
                  underTitle={
                    currentOpen ? (
                      <div>
                        <ArrowButton href={mailtoFor(currentJob.title)} label="Apply by Email" className="mt-8" />
                        <p className="mt-3 max-w-[22rem] text-[12.5px] leading-[1.6] text-[#111]/45">
                          {translate("Attach your CV and certificates before sending.")}
                        </p>
                      </div>
                    ) : undefined
                  }
                >
                  <div className="qf-panel">
                    <div className="space-y-1 text-[16px] text-black/70">
                      <p>
                        Email:{" "}
                        <a href={`mailto:${HR_EMAIL}`} className="underline underline-offset-4 hover:opacity-100">
                          {HR_EMAIL}
                        </a>
                      </p>
                      <p>
                        Hotline:{" "}
                        <a href={tel("012 932 700")} className="underline underline-offset-4 hover:opacity-100">
                          012 932 700
                        </a>
                      </p>
                    </div>
                    {currentOpen ? (
                      <div className="mt-6 border-t border-[#111]/10 pt-6">
                        <ApplyForm role={currentJob.title} />
                      </div>
                    ) : (
                      <p className="mt-6 border-t border-[#111]/10 pt-6 text-[15px] leading-[1.55] text-[#111]/60">
                        {translate("Applications for this role are closed. You can still email a speculative application to the team.")}
                      </p>
                    )}
                  </div>
                </JobStep>
              </div>
            </div>
          </article>
        ) : (
          /* =====================================================================
              CAREERS ARCHIVE
             ===================================================================== */
          <>
            {/* Full-height media cover, the same cover as Our Businesses: the photo drifts as the page scrolls. */}
            <ParallaxHero
              label={translate("Careers & recruitment")}
              title={[translate("Build the country."), translate("Build your career.")]}
              image="/Image/bce/site/about-careers.webp"
              alt="BCE boom pumps and crews on a suspended slab pour"
            />

            {/* Label with copy */}
            <section className="site-pad bg-white pb-2 pt-12 md:pt-14">
              <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
                <span
                  className="block font-mono text-[14px] uppercase leading-[1.6] tracking-[0.02em] md:col-span-3"
                  style={{ color: ACCENT }}
                >
                  Open positions
                </span>
                <p
                  data-split
                  className="max-w-[560px] text-[18px] leading-[1.5] tracking-[-0.01em] text-[#111]/70 md:col-span-5 md:col-start-8"
                >
                  Onshore or offshore — at BCE we move as one. Join a team shaped by Cambodia&rsquo;s hardest sites:
                  computerized batching plants, an accredited laboratory, hydraulic piling rigs and provincial pours,
                  backed by thirty years of stability and a safety-first culture.
                </p>
              </div>
            </section>

            {/* Board */}
            <section
              id="open-positions"
              className="site-pad scroll-mt-20 bg-white pb-16 pt-12 md:pb-24 md:pt-16"
            >
              <FilterBar
                facets={facets}
                selection={selection}
                onToggle={toggleValue}
                onClearFacet={clearFacet}
                onClearAll={clearFilters}
                label="Filter jobs"
                leading={
                  <label className="fx-search">
                    <Search aria-hidden />
                    <input
                      type="search"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search jobs or keywords"
                      aria-label="Search jobs"
                    />
                  </label>
                }
              />

              {vacancies.length === 0 ? (
                <div className="py-20">
                  <p className="text-[17px] font-medium">{translate("There are currently no open positions.")}</p>
                  <p className="mt-3 max-w-[34rem] text-[15px] leading-relaxed text-[#111]/55">
                    We still welcome speculative applications. Send your CV and a short note to{" "}
                    <a href={`mailto:${HR_EMAIL}`} className="underline underline-offset-4 hover:text-[#FB290E]">
                      {HR_EMAIL}
                    </a>
                    .
                  </p>
                  <p className="mt-2 max-w-[34rem] text-[13px] leading-relaxed text-[#111]/45">
                    See our{" "}
                    <a href="/privacy" className="underline underline-offset-4 hover:text-[#111]">Privacy policy</a>{" "}
                    for how we handle candidate information.
                  </p>
                </div>
              ) : filtered.length === 0 ? (
                <div className="py-20">
                  <p className="text-[17px] font-medium">{translate("No roles match these filters.")}</p>
                  <button
                    type="button"
                    data-slot="career-reset"
                    onClick={clearFilters}
                    className="mt-5 inline-flex h-10 items-center rounded-[3px] bg-[#111] px-5 font-mono text-[14px] uppercase tracking-[0.02em] text-white"
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                <ul data-reveal className="reveal">
                  {filtered.map((v, index) => (
                    <li key={v.id}>
                      <a
                        href={`/careers?job=${v.id}`}
                        onClick={(event) => {
                          event.preventDefault();
                          selectJob(v.id);
                        }}
                        className="career-row site-bleed site-pad group relative isolate grid grid-cols-1 items-center gap-2 py-5 text-[#111] transition-colors hover:opacity-100 md:grid-cols-12 md:gap-5 md:py-[27px]"
                      >
                        {index % 2 === 1 && <span aria-hidden className="absolute inset-0 -z-20 bg-[#F1F1EF]" />}
                        <span className="career-row-wipe" aria-hidden />
                        <h3 className="text-[16px] font-normal leading-snug tracking-[-0.005em] transition-colors duration-500 group-hover:text-[#F8F8F9] md:col-span-4">
                          {v.title}
                        </h3>
                        <span className="text-[13px] leading-snug text-[#111]/55 transition-colors duration-500 group-hover:text-[#F8F8F9]/70 md:col-span-3">
                          {v.location}
                        </span>
                        <span className="flex items-center text-[13px] leading-snug text-[#111]/70 transition-colors duration-500 group-hover:text-[#F8F8F9]/80 md:col-span-3">
                          {v.deadline}
                        </span>
                        <span className="flex items-center justify-between gap-3 md:col-span-2 md:justify-self-end">
                          {isOpen(v) ? (
                            <>
                              <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#111] transition-colors duration-500 group-hover:text-[#F8F8F9]">
                                How to Apply
                              </span>
                              <ArrowRight className="size-4 shrink-0 text-[#111] transition-colors duration-500 group-hover:text-[#F8F8F9]" />
                            </>
                          ) : (
                            <span className="rounded-[4px] bg-[#E6E7E9] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em] text-[#111]/50">
                              {translate("Closed")}
                            </span>
                          )}
                        </span>
                        <span className="sr-only">{v.type}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <StickyValues
              id="culture"
              label="BCE Workplace Culture"
              heading="Why Build Your Career at BCE: stability, modern fleet, safety and professional growth"
              items={cultureItems}
            />
          </>
        )}

        <Footer phones={phones} tel={tel} base="/" />
        <FluidCursor />
      </main>
    </>
  );
}
