import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { getLang, setLang } from "./i18n";
import { pathFor } from "./routes";

/**
 * Two-row site navigation matching the Cognesense header architecture:
 * - Top utility pill (right-aligned): Coverage, Resources, Careers, Contact, and EN / ខ្មែរ language switch.
 *   Collapses smoothly on scroll, handing the language switch to a compact second-bar pill beside the CTA.
 * - Bottom row: BCE lockup on the left; About Us +, Business +, Projects, Fleet, Quality +, Clients & Partners,
 *   and the outlined ■ GET A QUOTE ↵ CTA on the right.
 * - Hover/click on items with `+` opens a full-width white mega-panel with a downward clip-path wipe.
 * - Below 1024px, primary links and the desktop CTA collapse into a `● MENU` toggle opening a full-screen sheet.
 */

const revealListeners = new Set<() => void>();
let globalRevealed = false;

export function revealHeader() {
  globalRevealed = true;
  revealListeners.forEach((fn) => fn());
}

// Backwards compatibility export if needed
export function SharplinkButton() {
  return null;
}

const NAV_MIN = 1024;
const SCROLL_THRESHOLD = 40;

type NavLinkItem = {
  label: string;
  href: string;
  image?: string;
};

type MegaColumn = {
  kicker: string;
  href?: string;
  items: NavLinkItem[];
};

type BottomNavItem = {
  id: string;
  label: string;
  href: string;
  mega?: {
    kind: "about" | "business" | "quality";
    overview: { kicker: string; title: string; href: string };
    columns: MegaColumn[];
  };
};

const TOP_NAV: NavLinkItem[] = [
  { label: "Coverage", href: "/coverage" },
  { label: "Resources", href: "/resources" },
  { label: "Careers", href: "/careers" },
  { label: "Contact", href: "/contact" },
];

const BOTTOM_NAV: BottomNavItem[] = [
  {
    id: "about",
    label: "About Us",
    href: "/about",
    mega: {
      kind: "about",
      overview: { kicker: "Company", title: "About BCE", href: "/about" },
      columns: [
        {
          kicker: "Heritage & values",
          items: [
            { label: "About BCE", href: "/about" },
            { label: "Our story", href: "/about#ab-story" },
            { label: "Leadership", href: "/about#ab-lead" },
            { label: "Milestones", href: "/about#milestones" },
            { label: "Vision & values", href: "/about#values" },
          ],
        },
        {
          kicker: "Presence",
          items: [
            { label: "Coverage", href: "/coverage" },
            { label: "Clients & Partners", href: "/partners" },
            { label: "Careers", href: "/careers" },
          ],
        },
      ],
    },
  },
  {
    id: "business",
    label: "Business",
    href: "/businesses",
    mega: {
      kind: "business",
      overview: { kicker: "Overview", title: "All businesses", href: "/businesses" },
      columns: [
        {
          kicker: "Core divisions",
          items: [
            { label: "Ready-Mix Concrete", href: "/business/ready-mix-concrete", image: "/Image/bce/photos/concrete-discharge.webp" },
            { label: "Piling", href: "/business/piling", image: "/Image/bce/photos/pile-reinforcement.webp" },
            { label: "Construction", href: "/business/construction", image: "/Image/bce/photos/road-crew.webp" },
            { label: "Concrete Slab Works", href: "/business/concrete-slab-works", image: "/Image/bce/photos/slab-pour.webp" },
            { label: "Truck & Equipment Rental", href: "/business/equipment-rental", image: "/Image/bce/photos/mixer-pour.webp" },
            { label: "All businesses", href: "/businesses", image: "/Image/bce/hero_batching_plant.webp" },
          ],
        },
      ],
    },
  },
  {
    id: "projects",
    label: "Projects",
    href: "/projects",
  },
  {
    id: "fleet",
    label: "Fleet",
    href: "/fleet",
  },
  {
    id: "quality",
    label: "Quality",
    href: "/quality",
    mega: {
      kind: "quality",
      overview: { kicker: "Overview", title: "Quality & Capability", href: "/quality" },
      columns: [
        {
          kicker: "Laboratory",
          href: "/quality#laboratory",
          items: [
            { label: "In-house laboratory", href: "/quality#laboratory" },
            { label: "Raw materials", href: "/quality#raw-materials" },
            { label: "Calibration", href: "/quality#calibration" },
          ],
        },
        {
          kicker: "Assurance",
          href: "/quality#grades",
          items: [
            { label: "Concrete grades", href: "/quality#grades" },
            { label: "Health, safety & environment", href: "/quality#hse" },
            { label: "Quality documents", href: "/quality#documents" },
          ],
        },
      ],
    },
  },
  {
    id: "partners",
    label: "Clients & Partners",
    href: "/partners",
  },
];

function LangSwitch({ className = "" }: { className?: string }) {
  const lang = getLang();
  return (
    <div className={`cg-lang ${className}`} data-no-translate role="group" aria-label="Language">
      <button
        type="button"
        className={`cg-lang-btn ${lang === "en" ? "is-current" : ""}`}
        aria-pressed={lang === "en"}
        onClick={() => setLang("en")}
      >
        EN
      </button>
      <span className="cg-lang-sep" aria-hidden>/</span>
      <button
        type="button"
        className={`cg-lang-btn font-khmer ${lang === "km" ? "is-current" : ""}`}
        aria-pressed={lang === "km"}
        onClick={() => setLang("km")}
      >
        ខ្មែរ
      </button>
    </div>
  );
}

interface SiteHeaderProps {
  phones?: string[];
  tel?: (n: string) => string;
  base?: string;
}

export default function SiteHeader({ base = "" }: SiteHeaderProps) {
  const [isIn, setIsIn] = useState(() => globalRevealed || !document.documentElement.classList.contains("is-loading"));
  const [scrolled, setScrolled] = useState(() => typeof window !== "undefined" && window.scrollY > SCROLL_THRESHOLD);
  const [hasDarkHero, setHasDarkHero] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [mediaIndex, setMediaIndex] = useState(0);
  const [canHover, setCanHover] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [headerHeight, setHeaderHeight] = useState(112);

  const navRef = useRef<HTMLElement>(null);
  const panelsRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const handleReveal = () => setIsIn(true);
    revealListeners.add(handleReveal);
    return () => {
      revealListeners.delete(handleReveal);
    };
  }, []);

  // Detect whether this page opens with a dark top hero (homepage hero, ParallaxHero, Projects banner).
  useLayoutEffect(() => {
    const checkHero = () => {
      const candidates = document.querySelectorAll<HTMLElement>("[data-nav-dark], .pl-banner");
      const y = window.scrollY;
      let darkAtTop = false;
      for (const el of candidates) {
        const rect = el.getBoundingClientRect();
        const absTop = rect.top + y;
        if (absTop < 120 && rect.height > 120) {
          darkAtTop = true;
          break;
        }
      }
      setHasDarkHero(darkAtTop);
    };
    checkHero();
    const raf = requestAnimationFrame(checkHero);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Track scroll position for collapsing the top bar and turning the header solid white.
  useEffect(() => {
    let raf = 0;
    const sync = () => {
      raf = 0;
      setScrolled(window.scrollY > SCROLL_THRESHOLD);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(sync);
    };
    sync();
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("scroll", onScroll);
    };
  }, []);

  // Measure header bottom so fixed mega panels sit flush below it in both unscrolled and scrolled states.
  useLayoutEffect(() => {
    const el = navRef.current;
    if (!el) return;
    const measure = () => setHeaderHeight(Math.round(el.getBoundingClientRect().height));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [scrolled, open]);

  // Hover only opens mega-menus on real pointers >= 1024px; touch and narrow viewports use the MENU overlay.
  useEffect(() => {
    const mq = matchMedia(`(hover: hover) and (pointer: fine) and (min-width: ${NAV_MIN}px)`);
    const sync = () => setCanHover(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const close = useCallback(() => {
    window.clearTimeout(closeTimer.current);
    setOpen(null);
  }, []);

  const show = useCallback((id: string) => {
    window.clearTimeout(closeTimer.current);
    setOpen(id);
    setMediaIndex(0);
  }, []);

  const hide = useCallback((delay = 160) => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(null), delay);
  }, []);

  // Escape closes any open mega-menu or the mobile overlay.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (sheet) {
        setSheet(false);
        navRef.current?.querySelector<HTMLElement>(".cg-mobile-toggle")?.focus();
        return;
      }
      if (open) {
        const id = open;
        close();
        navRef.current?.querySelector<HTMLElement>(`[data-tab="${id}"]`)?.focus();
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open, sheet, close]);

  // Clicking outside the header and mega-panel closes any open mega-menu.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (target && (navRef.current?.contains(target) || panelsRef.current?.contains(target))) return;
      close();
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open, close]);

  // Lock page scroll while mobile menu overlay is open.
  useEffect(() => {
    if (!sheet) return;
    const root = document.documentElement;
    const lenis = (window as unknown as {
      __lenis?: { stop: () => void; start: () => void } | null;
    }).__lenis;
    root.classList.add("ls-lock");
    lenis?.stop();
    return () => {
      root.classList.remove("ls-lock");
      lenis?.start();
    };
  }, [sheet]);

  // Reset open menus across breakpoint transitions.
  useEffect(() => {
    const onResize = () => {
      if (innerWidth >= NAV_MIN) setSheet(false);
      else close();
    };
    addEventListener("resize", onResize);
    return () => removeEventListener("resize", onResize);
  }, [close]);

  const linkHref = (path: string) => {
    const clean = pathFor(path);
    return clean.startsWith("#") && base ? `${base}${clean}` : clean;
  };

  const solid = scrolled || open !== null;
  const isWhite = hasDarkHero && !solid && !sheet;
  const activeItem = BOTTOM_NAV.find((item) => item.id === open && item.mega);
  const businessItems = BOTTOM_NAV.find((item) => item.id === "business")?.mega?.columns[0]?.items ?? [];

  return (
    <>
      <header
        ref={navRef}
        data-nav
        className={`cg-nav ${isIn ? "is-in" : ""} ${isWhite ? "is-white" : "is-dark"} ${
          scrolled ? "is-scrolled" : ""
        } ${solid ? "is-solid" : ""} ${sheet ? "is-sheet-open" : ""}`}
        style={{ "--cg-header-h": `${headerHeight}px` } as CSSProperties}
      >
        <div className="cg-wrap">
          {/* TOP ROW: right-aligned compact utility bar */}
          <div className="cg-top-bar">
            <nav className="cg-top-menu" aria-label="Utility">
              {TOP_NAV.map((item) => (
                <a key={item.href} href={linkHref(item.href)} className="cg-top-link">
                  {item.label}
                </a>
              ))}
              <LangSwitch className="cg-top-lang" />
            </nav>
          </div>

          {/* BOTTOM ROW: logo left, primary nav + CTA right */}
          <div className="cg-bottom-row">
            <a href={base || "/"} className="cg-logo" aria-label="BCE., Ltd. — home">
              <img
                src={isWhite ? "/assets/bce-logo-lockup-2026.svg" : "/assets/bce-logo-lockup-ink-2026.svg"}
                alt=""
                className="cg-logo-img"
                width={67}
                height={40}
              />
            </a>

            <div className="cg-nav-main">
              <nav className="cg-nav-links" aria-label="Primary">
                {BOTTOM_NAV.map((item) => {
                  if (!item.mega) {
                    return (
                      <div key={item.id} className="cg-nav-item">
                        <a href={linkHref(item.href)} className="cg-link" data-tab={item.id}>
                          {item.label}
                        </a>
                      </div>
                    );
                  }
                  const isOpen = open === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`cg-nav-item has-mega${isOpen ? " is-active" : ""}`}
                      onMouseEnter={() => canHover && show(item.id)}
                      onMouseLeave={() => canHover && hide()}
                    >
                      <a
                        href={linkHref(item.href)}
                        className="cg-link"
                        data-tab={item.id}
                        aria-expanded={isOpen}
                        aria-controls={`cg-mega-${item.id}`}
                        onFocus={() => show(item.id)}
                        onClick={(e) => {
                          if (!canHover || isOpen) {
                            close();
                            return;
                          }
                          e.preventDefault();
                          show(item.id);
                        }}
                      >
                        <span>{item.label}</span>
                        <span className="cg-plus" aria-hidden>{isOpen ? "−" : "+"}</span>
                      </a>
                    </div>
                  );
                })}
              </nav>

              <a href={linkHref("/quote")} className="cg-cta">
                <span className="cg-cta-inner">
                  <span className="cg-dot" aria-hidden />
                  <span>Get a quote</span>
                </span>
                <span className="cg-cta-arrow" aria-hidden>↵</span>
              </a>

              {/* Revealed on scroll when the top bar collapses so language toggle stays reachable */}
              <div className="cg-second-bar">
                <LangSwitch />
              </div>

              <button
                type="button"
                id="mobileMenuToggle"
                className="cg-mobile-toggle"
                aria-label={sheet ? "Close menu" : "Open menu"}
                aria-expanded={sheet}
                aria-controls="mobileMenuPanel"
                onClick={() => setSheet((v) => !v)}
              >
                <span className="cg-mobile-dot" aria-hidden />
                <span>Menu</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* FULL-WIDTH MEGA MENU PANEL */}
      <div
        ref={panelsRef}
        className={`cg-mega-layer${activeItem ? " is-open" : ""}`}
        style={{ "--cg-panel-top": `${headerHeight}px` } as CSSProperties}
        onMouseEnter={() => window.clearTimeout(closeTimer.current)}
        onMouseLeave={() => canHover && hide(120)}
      >
        {BOTTOM_NAV.map((item) => {
          if (!item.mega) return null;
          const isOpen = open === item.id;
          const isBusiness = item.mega.kind === "business";
          return (
            <div
              key={item.id}
              id={`cg-mega-${item.id}`}
              className={`cg-mega-panel${isOpen ? " is-open" : ""}`}
              aria-hidden={!isOpen}
            >
              <div className={`cg-mega-wrap ${isBusiness ? "cg-mega-wrap--media" : "cg-mega-wrap--cols"}`}>
                <div className="cg-mega-left">
                  <p className="cg-mega-kicker">{item.mega.overview.kicker}</p>
                  <a
                    href={linkHref(item.mega.overview.href)}
                    className="cg-mega-overview"
                    onClick={close}
                  >
                    <span>{item.mega.overview.title}</span>
                    <span aria-hidden>→</span>
                  </a>
                </div>

                {item.mega.columns.map((col) => (
                  <div key={col.kicker} className="cg-mega-col">
                    {col.href ? (
                      <a href={linkHref(col.href)} className="cg-mega-kicker cg-mega-kicker--link" onClick={close}>
                        {col.kicker}
                      </a>
                    ) : (
                      <p className="cg-mega-kicker">{col.kicker}</p>
                    )}
                    <ul className="cg-mega-list">
                      {col.items.map((link, idx) => (
                        <li key={`${link.href}-${link.label}`}>
                          <a
                            href={linkHref(link.href)}
                            className="cg-mega-link"
                            onClick={close}
                            onMouseEnter={isBusiness ? () => setMediaIndex(idx) : undefined}
                            onFocus={isBusiness ? () => setMediaIndex(idx) : undefined}
                          >
                            {link.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}

                {isBusiness && (
                  <div className="cg-mega-col cg-mega-col--media" aria-hidden>
                    <div className="cg-mega-media">
                      {businessItems.map((b, i) =>
                        b.image ? (
                          <img
                            key={b.label}
                            src={b.image}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            className={i === mediaIndex ? "is-active" : ""}
                          />
                        ) : null,
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* MOBILE & TABLET (<1024px) MENU OVERLAY */}
      <div
        id="mobileMenuPanel"
        className={`cg-mobile-overlay${sheet ? " is-open" : ""}`}
        aria-hidden={!sheet}
        onClick={(e) => {
          if (e.target === e.currentTarget) setSheet(false);
        }}
      >
        <div className="cg-mobile-box">
          <div className="cg-mobile-head">
            <a href={base || "/"} className="cg-logo" onClick={() => setSheet(false)} aria-label="BCE., Ltd. — home">
              <img src="/assets/bce-logo-lockup-ink-2026.svg" alt="" className="cg-logo-img" width={54} height={32} />
            </a>
            <button type="button" className="cg-mobile-close" onClick={() => setSheet(false)}>
              Close
            </button>
          </div>

          <div className="cg-mobile-body">
            <nav className="cg-mobile-primary" aria-label="Mobile Primary">
              {BOTTOM_NAV.map((item) => {
                const expanded = openGroup === item.id;
                const subLinks = item.mega ? item.mega.columns.flatMap((c) => c.items) : [];
                return (
                  <div key={item.id} className={`cg-mobile-item${expanded ? " is-open" : ""}`}>
                    <div className="cg-mobile-row">
                      <a href={linkHref(item.href)} className="cg-mobile-link" onClick={() => setSheet(false)}>
                        {item.label}
                      </a>
                      {item.mega ? (
                        <button
                          type="button"
                          className="cg-mobile-acc"
                          aria-label={`${expanded ? "Hide" : "Show"} ${item.label}`}
                          aria-expanded={expanded}
                          onClick={() => setOpenGroup(expanded ? null : item.id)}
                        >
                          {expanded ? "−" : "+"}
                        </button>
                      ) : null}
                    </div>
                    {item.mega && expanded && (
                      <div className="cg-mobile-sub">
                        {subLinks.map((sub) => (
                          <a
                            key={`${sub.href}-${sub.label}`}
                            href={linkHref(sub.href)}
                            className="cg-mobile-sublink"
                            onClick={() => setSheet(false)}
                          >
                            {sub.label}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>

            <div className="cg-mobile-utility">
              {TOP_NAV.map((item) => (
                <a key={item.href} href={linkHref(item.href)} className="cg-mobile-util-link" onClick={() => setSheet(false)}>
                  {item.label}
                </a>
              ))}
            </div>
          </div>

          <div className="cg-mobile-foot">
            <a href={linkHref("/quote")} className="cg-cta cg-cta--mobile" onClick={() => setSheet(false)}>
              <span className="cg-cta-inner">
                <span className="cg-dot" aria-hidden />
                <span>Get a quote</span>
              </span>
              <span className="cg-cta-arrow" aria-hidden>↵</span>
            </a>
            <LangSwitch />
          </div>
        </div>
      </div>
    </>
  );
}
