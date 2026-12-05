import { useEffect, useLayoutEffect, useRef, useState } from "react";
import ArrowButton from "./ArrowButton";
import { getLang, setLang } from "./i18n";
import { pathFor } from "./routes";

/**
 * Two-row site navigation matching the Cognesense header layout:
 * - Top utility pill (right-aligned): Coverage, Resources, Careers, Contact, and EN / ខ្មែរ language switch.
 *   Collapses smoothly on scroll, handing the language switch to a compact second-bar pill beside the CTA.
 * - Bottom row: BCE lockup on the left; About Us, Business, Projects, Fleet, Quality, Clients & Partners,
 *   and the site's ArrowButton ("Get a quote") on the right.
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
  id?: string;
  label: string;
  href: string;
};

const TOP_NAV: NavLinkItem[] = [
  { label: "Service Coverage", href: "/coverage" },
  { label: "Resources", href: "/resources" },
  { label: "Recruitment", href: "/careers" },
  { label: "Blog", href: "/blog" },
  { label: "Contact Us", href: "/contact" },
];

const BOTTOM_NAV: NavLinkItem[] = [
  { id: "home", label: "Home", href: "/" },
  { id: "about", label: "About Us", href: "/about" },
  { id: "business", label: "Business", href: "/businesses" },
  { id: "projects", label: "Projects", href: "/projects" },
  { id: "fleet", label: "Fleet", href: "/fleet" },
  { id: "quality", label: "Quality", href: "/quality" },
  { id: "partners", label: "Clients & Partners", href: "/partners" },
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
  const [hidden, setHidden] = useState(false);
  const [hasDarkHero, setHasDarkHero] = useState(false);
  const [sheet, setSheet] = useState(false);
  const navRef = useRef<HTMLElement>(null);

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
    let raf = requestAnimationFrame(checkHero);
    // Pages that swap views in place (e.g. Careers list → job detail) change whether a dark hero sits under the
    // header, so re-check whenever the page height changes or history moves.
    const recheck = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(checkHero);
    };
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(recheck) : null;
    observer?.observe(document.body);
    addEventListener("popstate", recheck);
    return () => {
      cancelAnimationFrame(raf);
      observer?.disconnect();
      removeEventListener("popstate", recheck);
    };
  }, []);

  // Track scroll position and direction: stay visible at top, hide on scroll down, stick back on scroll up.
  useEffect(() => {
    let raf = 0;
    let lastY = Math.max(0, window.scrollY);
    const sync = () => {
      raf = 0;
      const y = Math.max(0, window.scrollY);
      setScrolled(y > SCROLL_THRESHOLD);
      if (y <= 120) {
        setHidden(false);
        lastY = y;
        return;
      }
      const delta = y - lastY;
      if (Math.abs(delta) < 4) return;
      setHidden(delta > 0);
      lastY = y;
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

  // Escape closes the mobile overlay and returns focus to the MENU toggle.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && sheet) {
        setSheet(false);
        navRef.current?.querySelector<HTMLElement>(".cg-mobile-toggle")?.focus();
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [sheet]);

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

  // Reset mobile menu when resizing into desktop.
  useEffect(() => {
    const onResize = () => {
      if (innerWidth >= NAV_MIN) setSheet(false);
    };
    addEventListener("resize", onResize);
    return () => removeEventListener("resize", onResize);
  }, []);

  const linkHref = (path: string) => {
    const clean = pathFor(path);
    return clean.startsWith("#") && base ? `${base}${clean}` : clean;
  };
  const currentPath = typeof window !== "undefined" ? window.location.pathname.replace(/\/+$/, "") || "/" : "/";
  const isCurrent = (path: string) => {
    const target = pathFor(path).replace(/\/+$/, "") || "/";
    if (target === "/") return currentPath === "/";
    if (target === "/businesses") return currentPath === "/businesses" || currentPath.startsWith("/business/");
    if (target === "/projects") return currentPath === "/projects" || currentPath.startsWith("/project/");
    return currentPath === target;
  };

  const solid = scrolled;
  const isWhite = hasDarkHero && !solid && !sheet;

  return (
    <>
      <header
        ref={navRef}
        data-nav
        className={`cg-nav ${isIn ? "is-in" : ""} ${isWhite ? "is-white" : "is-dark"} ${
          scrolled ? "is-scrolled" : ""
        } ${solid ? "is-solid" : ""} ${hidden && !sheet ? "is-hidden" : ""} ${sheet ? "is-sheet-open" : ""}`}
      >
        <div className="cg-wrap">
          {/* TOP ROW: right-aligned compact utility bar */}
          <div className="cg-top-bar">
            <nav className="cg-top-menu" aria-label="Utility">
              {TOP_NAV.map((item) => {
                const active = isCurrent(item.href);
                return (
                  <a
                    key={item.href}
                    href={linkHref(item.href)}
                    className={`cg-top-link ${active ? "is-active" : ""}`}
                    aria-current={active ? "page" : undefined}
                  >
                    {item.label}
                  </a>
                );
              })}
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
                  const active = isCurrent(item.href);
                  return (
                    <div key={item.id ?? item.href} className="cg-nav-item">
                      <a
                        href={linkHref(item.href)}
                        className={`cg-link ${active ? "is-active" : ""}`}
                        data-tab={item.id}
                        aria-current={active ? "page" : undefined}
                      >
                        {item.label}
                      </a>
                    </div>
                  );
                })}
              </nav>

              <ArrowButton
                href={linkHref("/quote")}
                label="Get a quote"
                theme={isWhite ? "outline-white" : "outline"}
                className="cg-quote"
                style={{ height: 44, minHeight: 44 }}
              />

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
              {BOTTOM_NAV.map((item) => (
                <div key={item.id ?? item.href} className="cg-mobile-item">
                  <div className="cg-mobile-row">
                    <a href={linkHref(item.href)} className="cg-mobile-link" onClick={() => setSheet(false)}>
                      {item.label}
                    </a>
                  </div>
                </div>
              ))}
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
            <ArrowButton
              href={linkHref("/quote")}
              label="Get a quote"
              theme="black"
              className="cg-quote"
              onClick={() => setSheet(false)}
            />
            <LangSwitch />
          </div>
        </div>
      </div>
    </>
  );
}
