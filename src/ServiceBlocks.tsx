import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import ArrowButton from "./ArrowButton";
import { LineIcon } from "./LineIcon";

// Building blocks after olympic.no/what-we-do-services (design by KIND), shared by Our Businesses and Technical
// Capabilities. Measurements follow their stylesheet (12 columns, 24px gutter, 48px margin; 20px under 1024px):
// - ParallaxHero: full-screen photo under a dark scrim with the label and title set on the baseline at the bottom (the
//   careers cover). As the hero leaves the viewport its content drifts down by 40vh and the photo by a further 40vh
//   (their view-timeline "exit" parallax), so the copy scrolls at 60% speed and the photo at 20%, and the next section
//   rises over it.
// - LabelCopy: mono label on the left, copy from column 8.
// - TextMedia: text in columns 1-5 (or 8-11 reversed) with the copy pinned low, and a portrait photo in columns 8-12
//   (or 1-5) that slides from -15% to 0 while the panel crosses the viewport ("entry 0%" to "cover 100%").
// - DarkMedia: the full-bleed dark band with the photo flush to the page edge.
// - OlButton: the homepage's ArrowButton.
// Type, colours, buttons and text reveals follow the homepage (TT Commons 500, sentence-case titles, grey labels, line
// reveals via data-split); only the layouts and scroll effects come from Olympic.
// - CardSlider: their looping "onboard" slider: centred cards with the previous card fully visible, images that
//   drift against the motion, a progress line and arrow buttons.
// - PageHeader + LeadText: the inner-page header of olympic.no/sustainability-quality-safety-management-systems: mono
//   label and uppercase title, then a full-bleed banner (1728:1147) whose photo slides from -15% to 0 as it crosses the
//   viewport, then the page introduction in large type across nine columns.
// The scroll effects are driven by useScrollParallax (one rAF per scroll) so they run in every browser with Lenis.

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export function useScrollParallax(rootRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const els = [...root.querySelectorAll<HTMLElement>("[data-px]")];
    let raf = 0;
    const update = () => {
      raf = 0;
      const vh = innerHeight;
      els.forEach((el) => {
        const r = el.getBoundingClientRect();
        const p = el.dataset.px === "hero"
          ? (vh - r.bottom) / Math.max(1, Math.min(r.height, vh))
          : (vh - r.top) / (vh + r.height);
        el.style.setProperty("--p", clamp(p).toFixed(4));
      });
    };
    const request = () => (raf ||= requestAnimationFrame(update));
    update();
    addEventListener("scroll", request, { passive: true });
    addEventListener("resize", request);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("scroll", request);
      removeEventListener("resize", request);
    };
  }, [rootRef]);
}

// The cover every page opens with, after the careers page: a full-height photo under a dark scrim, with the label and
// the oversized title set on the baseline at the bottom. It keeps the Olympic exit parallax from Our Businesses, so the
// copy drifts at 60% of the scroll and the photo at 20%, and the page body rises over it. `title` takes an array when the
// heading should break over set lines (the careers cover).
export function ParallaxHero({ label, title, image, alt = "", headerTitle, children }: {
  label?: string;
  title: string | string[];
  image: string;
  alt?: string;
  headerTitle?: string;
  children?: ReactNode;
}) {
  const lines = Array.isArray(title) ? title : [title];
  return (
    <header data-px="hero" data-nav-dark data-header-title={headerTitle ?? label ?? lines[0]} className="ol-hero">
      <div className="ol-hero-c">
        <div className="ol-hero-bg">
          <div className="ol-hero-media">
            <img className="fit-bg" src={image} alt="" aria-hidden="true" draggable="false" data-no-parallax />
            <img className="fit-fg" src={image} alt={alt} fetchPriority="high" data-no-parallax />
          </div>
          <span className="ol-hero-scrim" aria-hidden />
        </div>
        <div className="ol-hero-wrap">
          {label ? <p data-split="content" className="ol-hero-label">{label}</p> : null}
          <h1 data-split className="ol-hero-title">
            {lines.map((line, i) => (
              <span key={line} className="ol-hero-line">{i ? " " : null}{line}</span>
            ))}
          </h1>
          {children}
        </div>
      </div>
    </header>
  );
}

export function LabelCopy({ label, children, after, className = "" }: { label: string; children: string; after?: ReactNode; className?: string }) {
  return (
    <section aria-label={label} className={`ol-lwc ${className}`}>
      <h2 data-split="content" className="ol-label ol-lwc-label">{label}</h2>
      <div className="ol-lwc-content">
        <p data-split className="ol-lwc-copy">{children}</p>
        {after}
      </div>
    </section>
  );
}

export function PageHeader({ label, title, image, alt }: { label: string; title: string; image: string; alt: string }) {
  return (
    <header data-header-title={label} className="ol-head ol-hl">
      <div className="ol-hl-wrap">
        <p data-split="content" className="ol-label">{label}</p>
        <h1 data-split className="ol-hl-title">{title}</h1>
      </div>
      <div data-px="media" data-nav-dark className="ol-hl-media">
        <div className="ol-px-media"><img src={image} alt={alt} fetchPriority="high" /></div>
      </div>
    </header>
  );
}

export function LeadText({ children, after, className = "" }: { children: string; after?: ReactNode; className?: string }) {
  return (
    <section aria-label="Introduction" className={`ol-head ol-lead ${className}`}>
      <div className="ol-lead-content">
        <p data-split className="ol-lead-copy">{children}</p>
        {after}
      </div>
    </section>
  );
}

// Buttons use the homepage's ArrowButton (black on light sections, translucent white on dark ones); icon-only
// buttons (the slider arrows) are small black squares in the same style.
export function OlButton({ label, href, onClick, dark = false, className = "", icon }: {
  label: string;
  href?: string;
  onClick?: () => void;
  dark?: boolean;
  className?: string;
  icon?: ReactNode;
}) {
  if (!icon) return <ArrowButton href={href} label={label} onClick={onClick} theme={dark ? "white" : "black"} className={`ol-arrow-btn ${className}`} />;
  return <button type="button" onClick={onClick} className={`ol-nav-btn ${className}`} aria-label={label}>{icon}</button>;
}

export type PhotoSlide = { src: string; alt: string };

const PHOTO_HOLD_MS = 5000;
const PHOTO_LEAVE_MS = 900;

/** Deduplicate slides by URL; caps at 4 by default so the rail stays compact. */
export function dedupeSlides(slides: PhotoSlide[], max = 4): PhotoSlide[] {
  const seen = new Set<string>();
  const out: PhotoSlide[] = [];
  for (const slide of slides) {
    if (!slide.src || seen.has(slide.src)) continue;
    seen.add(slide.src);
    out.push(slide);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Auto-advancing photo deck for split portrait/media frames, matching the homepage HeroBanner's progress rail.
 * Only advances while the frame is visible in the viewport and the tab is active.
 */
export function PhotoAutoSlider({ slides, label = "Section photos", max = 4 }: { slides: PhotoSlide[]; label?: string; max?: number }) {
  const list = dedupeSlides(slides, max);
  const [active, setActive] = useState(0);
  const [leaving, setLeaving] = useState<number | null>(null);
  const [inView, setInView] = useState(false);
  const [reduced] = useState(
    () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const hostRef = useRef<HTMLDivElement>(null);
  const fills = useRef<(HTMLSpanElement | null)[]>([]);
  const activeRef = useRef(0);
  const startRef = useRef(0);
  const leaveTimer = useRef<number | undefined>(undefined);

  const go = useCallback(
    (index: number) => {
      if (list.length < 2) return;
      const next = ((index % list.length) + list.length) % list.length;
      if (next === activeRef.current) return;
      startRef.current = performance.now();
      const previous = activeRef.current;
      setLeaving(previous);
      activeRef.current = next;
      setActive(next);
      window.clearTimeout(leaveTimer.current);
      leaveTimer.current = window.setTimeout(() => setLeaving(null), PHOTO_LEAVE_MS);
    },
    [list.length],
  );

  useEffect(() => {
    const el = hostRef.current;
    if (!el || list.length < 2) return;
    const io = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [list.length]);

  useEffect(() => {
    fills.current.forEach((fill, index) => {
      if (index === active || !fill) return;
      fill.style.transform = "scaleX(0)";
    });
  }, [active]);

  useEffect(() => {
    if (reduced || !inView || list.length < 2) return;
    let frame = 0;
    const step = (now: number) => {
      frame = requestAnimationFrame(step);
      if (document.hidden) {
        startRef.current = now;
        return;
      }
      const progress = (now - startRef.current) / PHOTO_HOLD_MS;
      const fill = fills.current[activeRef.current];
      if (fill) fill.style.transform = `scaleX(${Math.min(progress, 1).toFixed(4)})`;
      if (progress >= 1) go(activeRef.current + 1);
    };
    frame = requestAnimationFrame(step);
    startRef.current = performance.now();
    return () => cancelAnimationFrame(frame);
  }, [go, inView, list.length, reduced]);

  useEffect(() => () => window.clearTimeout(leaveTimer.current), []);

  if (list.length <= 1) {
    return (
      <div className="ol-photo-slider" data-no-parallax>
        <div className="ol-px-media">
          <div className="ol-photo-single">
            <img className="fit-bg" src={list[0]?.src ?? ""} alt="" aria-hidden="true" loading="lazy" data-no-parallax />
            <img className="fit-fg" src={list[0]?.src ?? ""} alt={list[0]?.alt ?? ""} loading="lazy" data-no-parallax />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={hostRef} className="ol-photo-slider" data-no-parallax>
      <div className="ol-px-media ol-photo-deck">
        {list.map((slide, index) => (
          <div
            key={slide.src}
            className={`ol-photo-slide${index === active ? " is-active" : ""}${index === leaving ? " is-leaving" : ""}`}
          >
            <img
              className="fit-bg"
              src={slide.src}
              alt=""
              aria-hidden="true"
              loading={index === 0 ? "eager" : "lazy"}
              data-no-parallax
            />
            <img
              className="fit-fg"
              src={slide.src}
              alt={slide.alt}
              loading={index === 0 ? "eager" : "lazy"}
              data-no-parallax
            />
          </div>
        ))}
      </div>
      <div className="ol-photo-rail-wrap">
        <div className="ol-photo-rail" role="tablist" aria-label={label}>
          {list.map((slide, index) => (
            <button
              key={slide.src}
              type="button"
              role="tab"
              aria-selected={index === active}
              aria-label={`Photo ${index + 1} of ${list.length}`}
              className={`hb-rail-item${index === active ? " is-active" : ""}`}
              onClick={() => go(index)}
            >
              <span className="hb-rail-index">{String(index + 1).padStart(2, "0")}</span>
              <span className="hb-rail-track" aria-hidden>
                <span
                  ref={(node) => { fills.current[index] = node; }}
                  className="hb-rail-fill"
                />
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

type PanelProps = {
  id?: string;
  kicker: string;
  title: string;
  image: string;
  alt: string;
  images?: PhotoSlide[];
  reverse?: boolean;
  /** Copy paragraphs, pinned to the bottom of the text column. */
  copy: string[];
  /** Anything after the copy: a button, a ruled list. */
  children?: ReactNode;
  className?: string;
};

export function TextMedia({ id, kicker, title, image, alt, images, reverse = false, copy, children, className = "" }: PanelProps) {
  const hid = id ? `${id}-title` : undefined;
  const slides = images?.length ? images : [{ src: image, alt }];
  return (
    <section id={id} data-header-title={title} aria-labelledby={hid} className={`ol-tm ${reverse ? "ol-tm--reverse" : ""} ${className}`}>
      <div data-px="media" className="ol-tm-grid">
        <div className="ol-tm-content">
          <p data-split="content" className="ol-label ol-tm-label">{kicker}</p>
          <h2 id={hid} data-split className="ol-tm-title">{title}</h2>
          <div className="ol-tm-copy">{copy.map((c) => <p key={c} data-split="content">{c}</p>)}</div>
          {children}
        </div>
        <div className="ol-tm-media">
          <PhotoAutoSlider slides={slides} label={title} max={images?.length || 4} />
        </div>
      </div>
    </section>
  );
}

export function DarkMedia({ id, kicker, title, image, alt, reverse = true, copy, children, className = "" }: PanelProps) {
  const hid = id ? `${id}-title` : undefined;
  return (
    <section id={id} data-nav-dark data-header-title={title} aria-labelledby={hid} className={`ol-dk ${reverse ? "ol-dk--reverse" : ""} ${className}`}>
      <div data-px="media" className="ol-dk-wrap">
        <div className="ol-dk-content">
          <p data-split="content" className="ol-label ol-dk-label">{kicker}</p>
          <h2 id={hid} data-split className="ol-tm-title ol-dk-title">{title}</h2>
          <div className="ol-dk-copy">{copy.map((c) => <p key={c} data-split="content">{c}</p>)}</div>
          {children}
        </div>
        <div className="ol-dk-media">
          <div className="ol-px-media">
            <img className="fit-bg" src={image} alt="" aria-hidden="true" loading="lazy" data-no-parallax />
            <img className="fit-fg" src={image} alt={alt} loading="lazy" data-no-parallax />
          </div>
        </div>
      </div>
    </section>
  );
}

const Arrow = ({ dir }: { dir: 1 | -1 }) => (
  <svg viewBox="0 0 12 10" width="12" height="10" fill="none" aria-hidden style={{ transform: dir < 0 ? "scaleX(-1)" : undefined }}>
    <path d="M0 5h11M7 1l4 4-4 4" stroke="currentColor" strokeWidth="1.1" />
  </svg>
);

export type SlideItem = {
  title: string
  text: string
  /** The card is photographic when it carries an image. */
  image?: string
  alt?: string
  /** Or it is a paper card carrying this line icon instead (the strategic pillars on About). */
  icon?: string
}

// Slide metrics from their breakpoints: two cards between 162px bleeds on desktop, 312.5px cards on tablets, one
// card less three margins on phones. Desktop and tablet offset the centre by one card so the previous card shows.
function metrics(w: number) {
  if (w >= 1024) { const gap = 24, sw = (w - 3 * gap - 2 * 162) / 2; return { gap, sw, pad: sw + gap }; }
  if (w >= 768) { const gap = 20, sw = 312.5; return { gap, sw, pad: sw + gap }; }
  const gap = 16, sw = w - 3 * (w <= 519 ? 16 : 20);
  return { gap, sw, pad: 0 };
}

export function CardSlider({ items, label }: { items: SlideItem[]; label: string }) {
  const n = items.length;
  const rootRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1440);
  // Unbounded step counter keeps every slot at a fixed offset on one sliding stage, so wrapping cards never jump or
  // cross over neighboring boxes during fast clicks or 4-card layouts.
  const [step, setStep] = useState(0);
  const [drag, setDrag] = useState(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; id: number } | null>(null);
  // One-shot: card icons trace themselves in the first time the slider reaches the screen.
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || seen) return;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setSeen(true);
      io.disconnect();
    }, { threshold: 0.2 });
    io.observe(el);
    // The marks start hidden (stroke-dashoffset 1); if the observer never delivers, show them rather than lose them.
    const safety = setTimeout(() => setSeen(true), 2500);
    return () => { io.disconnect(); clearTimeout(safety); };
  }, [seen]);

  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const go = useCallback((delta: number) => setStep((s) => s + delta), []);
  if (n === 0) return null;

  const { gap, sw, pad } = metrics(width);
  const unit = sw + gap;
  const active = ((step % n) + n) % n;
  const activeLeft = pad + (width - pad) / 2 - sw / 2;
  // Three buffer slots on each side keep entry/exit cards off-viewport on desktop (where -2 and +1 peek).
  const slots = [-3, -2, -1, 0, 1, 2, 3].map((offset) => step + offset);

  const onDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    start.current = { x: e.clientX, id: e.pointerId };
  };
  const onMove = (e: React.PointerEvent) => {
    if (!start.current || start.current.id !== e.pointerId) return;
    const dx = e.clientX - start.current.x;
    if (!dragging && Math.abs(dx) > 6) {
      setDragging(true);
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    if (dragging || Math.abs(dx) > 6) setDrag(dx);
  };
  const onUp = () => {
    if (!start.current) return;
    start.current = null;
    if (Math.abs(drag) > 25) go(-Math.sign(drag) * Math.max(1, Math.round(Math.abs(drag) / unit)));
    setDrag(0);
    setDragging(false);
  };

  return (
    <div className="ol-slider" role="region" aria-roledescription="carousel" aria-label={label}
      onKeyDown={(e) => { if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1); }}>
      <div ref={rootRef} className={`ol-slider-track ${dragging ? "is-dragging" : ""}`}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onLostPointerCapture={onUp}>
        <div
          className="ol-slider-stage"
          style={{
            transform: `translate3d(${activeLeft - step * unit + drag}px, 0, 0)`,
            "--dur": dragging ? "0ms" : "900ms",
          } as CSSProperties}
        >
          {slots.map((slot) => {
            const k = ((slot % n) + n) % n;
            const it = items[k];
            const rel = slot - step;
            const style = {
              width: sw,
              transform: `translate3d(${slot * unit}px, 0, 0)`,
              "--sp": clamp(rel, -1.5, 1.5).toFixed(4),
              "--i": Math.abs(rel),
            } as CSSProperties;
            return (
              <article key={slot} className={`ol-slide${it.icon ? " ol-slide--icon" : ""}${it.icon && seen ? " is-seen" : ""}`} style={style} aria-roledescription="slide" aria-label={`${k + 1} of ${n}`} aria-hidden={Math.abs(rel) > 1}>
                {!it.icon && (
                  <div className="ol-slide-media"><img src={it.image} alt={it.alt} loading="lazy" draggable={false} /></div>
                )}
                <div className={`ol-slide-content${it.icon ? " ol-slide-content--icon" : ""}`}>
                  <h3 className="ol-slide-title">{it.title}</h3>
                  {it.icon && (
                    <span className="ol-slide-icon" aria-hidden><LineIcon name={it.icon} className="ol-slide-mark" draw /></span>
                  )}
                  <p className="ol-slide-text">{it.text}</p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
      <div className="ol-slider-pagination" aria-hidden>
        <span style={{ transform: `scaleX(${(active + 1) / n})` }} />
      </div>
      <div className="ol-slider-nav">
        <OlButton label="Previous" onClick={() => go(-1)} icon={<Arrow dir={-1} />} />
        <OlButton label="Next" onClick={() => go(1)} icon={<Arrow dir={1} />} />
      </div>
    </div>
  );
}

export type DialogContent = {
  kicker: string;
  title: string;
  image: string;
  lead: string;
  body: string[];
  listLabel: string;
  list: string[];
  quoteHref?: string;
  projectHref?: string;
  projectLabel?: string;
};

// Their read-more dialog: a 684px sheet sliding in from the right over a blurred, dimmed page, photo on top, then
// label and title, then a short headline beside the description. Escape, the backdrop or the close square dismiss it.
export function ReadMoreDialog({ content, open, onClose }: { content: DialogContent | null; open: boolean; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const lenis = (window as unknown as { __lenis?: { stop: () => void; start: () => void } | null }).__lenis;
    lenis?.stop();
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    sheetRef.current?.scrollTo(0, 0);
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", onKey);
    return () => {
      removeEventListener("keydown", onKey);
      lenis?.start();
      html.style.overflow = prev;
    };
  }, [open, onClose]);

  return (
    <div className={`ol-dialog ${open ? "is-open" : ""}`} inert={!open} aria-hidden={!open}>
      <div className="ol-dialog-backdrop" onClick={onClose} />
      <div className="ol-dialog-container">
        <button ref={closeRef} type="button" onClick={onClose} className="ol-dialog-close" aria-label="Close">
          <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="1.2" /></svg>
        </button>
        <div ref={sheetRef} role="dialog" aria-modal="true" aria-labelledby="ol-dialog-title" className="ol-dialog-sheet" data-lenis-prevent>
          {content && (
            <div key={content.title} className="ol-dialog-inner">
              <div className="ol-dialog-media"><img src={content.image} alt="" /></div>
              <div className="ol-dialog-header">
                <span className="ol-label">{content.kicker}</span>
                <h2 id="ol-dialog-title" className="ol-dialog-title">{content.title}</h2>
              </div>
              <div className="ol-dialog-block">
                <p className="ol-dialog-headline">{content.lead}</p>
                <div className="ol-dialog-desc">
                  {content.body.map((b) => <p key={b}>{b}</p>)}
                  <p>{content.listLabel}</p>
                  <ul>{content.list.map((t) => <li key={t}>{t}</li>)}</ul>
                </div>
              </div>
              {(content.quoteHref || content.projectHref) && (
                <div className="ol-dialog-actions flex flex-wrap items-center gap-4 border-t border-[rgb(17_17_17_/_0.1)] px-[25px] py-8 max-md:px-4 max-md:py-6">
                  {content.quoteHref && (
                    <ArrowButton href={content.quoteHref} label="Contact us" theme="black" onClick={onClose} />
                  )}
                  {content.projectHref && (
                    <ArrowButton href={content.projectHref} label={content.projectLabel ? `View ${content.projectLabel}` : "View related project"} theme="outline" onClick={onClose} />
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
