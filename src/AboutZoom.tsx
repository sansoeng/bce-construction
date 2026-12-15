import { useLayoutEffect, useRef } from "react";
import { getLang, translate } from "./i18n";
import { about } from "./about";

// "Who we are" as a scroll-driven zoom-out, after toptier.relats.com's intro: a sticky screen inside a 400vh section
// (200vh below 1100px) holds a brick grid of full-screen photos (two above, three across the middle, two below). The
// middle photo fills the screen; as you scroll the grid scales from 1 to .51 (linear), every photo clips in to
// inset(10px round 10px) (expo.out), and in the last stretch the grid and copy drift up 25vh (expo.in) into the exit.
// Over the same scroll two statements fade in character by character, then out again (their 0-2 in, 2-4 out, 4-6
// in, 6-8 out timeline). Khmer fades by word, since splitting Khmer clusters into separate spans breaks their shaping.
// Real BCE project and plant photography
const photo = (id: string) =>
  !id || /^(\/|https?:\/\/|data:)/i.test(id) ? id : `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1800&q=70`;

type Tile = { pos: string; id: string; alt: string; focus?: string };
const ROWS: { row: string; tiles: Tile[] }[] = [
  { row: "top", tiles: [
    { pos: "midleft", id: "/Image/bce/site/bd-slab-hero.webp", alt: "BCE boom pump and crew placing an industrial concrete floor slab" },
    { pos: "midright", id: "/Image/bce/site/milestone-1995.webp", alt: "Wheel loader managing graded aggregate stockpiles at the BCE yard" },
  ] },
  { row: "center", tiles: [
    { pos: "left", id: "/Image/bce/projects/tower-foundations-02.webp", alt: "Steel reinforcement and boom pump delivery on a multi-storey building deck" },
    { pos: "center", id: "/Image/bce/site/hero-slide-01.webp", alt: "BCE concrete mixer truck fleet lined up at the Battambang batching plant" },
    { pos: "right", id: "/Image/bce/site/bd-rmc-mass.webp", alt: "Boom pump placing concrete across a wide reinforced foundation slab" },
  ] },
  { row: "bottom", tiles: [
    { pos: "midleft", id: "/Image/bce/site/hero-piling-2026.webp", alt: "BCE piling rigs installing reinforced concrete piles on a foundation site" },
    { pos: "midright", id: "/Image/bce/site/milestone-2020.webp", alt: "BCE site engineers and supervisors coordinating structural works" },
  ] },
];

const TITLES_FALLBACK = about.zoom.statements;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const expoOut = (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));
const expoIn = (t: number) => (t <= 0 ? 0 : 2 ** (10 * t - 10));

type WordSegmenter = { segment(text: string): Iterable<{ segment: string; isWordLike?: boolean }> };
const SegmenterCtor = (Intl as unknown as { Segmenter?: new (l: string, o: { granularity: "word" }) => WordSegmenter }).Segmenter;

// English: words (kept whole when wrapping) made of character spans. Khmer: one span per dictionary word.
function Statement({ text, index }: { text: string; index: number }) {
  const khmer = getLang() === "km";
  if (khmer) {
    const words = SegmenterCtor ? [...new SegmenterCtor("km", { granularity: "word" }).segment(text)].map((s) => s.segment) : text.split(/(\s+)/);
    return (
      <p className={`abz-title abz-title-${index}`} aria-hidden>
        {words.map((w, i) => (/^\s+$/.test(w) ? w : <span key={i} className="abz-char">{w}</span>))}
      </p>
    );
  }
  return (
    <p className={`abz-title abz-title-${index}`} aria-hidden>
      {text.split(/(\s+)/).map((w, i) =>
        /^\s+$/.test(w) ? " " : (
          <span key={i} className="abz-word">
            {[...w].map((c, k) => <span key={k} className="abz-char">{c}</span>)}
          </span>
        ),
      )}
    </p>
  );
}

export default function AboutZoom() {
  const sectionRef = useRef<HTMLElement>(null);
  const rowsRef = useRef<HTMLDivElement>(null);
  const centerRef = useRef<HTMLDivElement>(null);
  const titles = (about.zoom.statements.length ? about.zoom.statements : TITLES_FALLBACK).slice(0, 2).map(translate);

  useLayoutEffect(() => {
    const section = sectionRef.current, rows = rowsRef.current, center = centerRef.current;
    if (!section || !rows || !center) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      section.classList.add("is-static");
      return;
    }
    const tiles = [...rows.querySelectorAll<HTMLElement>(".abz-tile")];
    const charSets = [...center.querySelectorAll<HTMLElement>(".abz-title")].map((t) => [...t.querySelectorAll<HTMLElement>(".abz-char")]);

    let frame = 0;
    const update = () => {
      frame = 0;
      const r = section.getBoundingClientRect();
      const p = clamp01(-r.top / Math.max(1, r.height - innerHeight));
      const lift = -25 * expoIn(p);
      rows.style.transform = `translate3d(0, ${lift.toFixed(3)}vh, 0) scale(${(1 - 0.49 * p).toFixed(4)})`;
      center.style.transform = `translate3d(0, ${lift.toFixed(3)}vh, 0)`;
      const inset = (10 * expoOut(p)).toFixed(2);
      tiles.forEach((t) => (t.style.clipPath = `inset(${inset}px round ${inset}px)`));
      // Each statement: characters fade in one after another over 2 units, then out over the next 2.
      const T = p * 4 * charSets.length;
      charSets.forEach((chars, i) => {
        const n = chars.length;
        chars.forEach((c, k) => {
          const start = 4 * i + k / n;
          c.style.opacity = String(Math.max(0.0001, clamp01(T - start) - clamp01(T - start - 2)));
        });
      });
    };
    const request = () => (frame ||= requestAnimationFrame(update));
    update();
    addEventListener("scroll", request, { passive: true });
    addEventListener("resize", request);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", request);
      removeEventListener("resize", request);
    };
  }, []);

  return (
    <section ref={sectionRef} data-nav-dark data-header-title="Who we are" aria-labelledby="ab-who" className="abz mt-24 md:mt-40">
      <h2 id="ab-who" className="sr-only">Who we are</h2>
      <p className="sr-only">{titles.join(". ")}</p>
      <div className="abz-sticky">
        <div ref={rowsRef} className="abz-rows">
          {ROWS.map(({ row, tiles }) => (
            <div key={row} className={`abz-row abz-row-${row}`}>
              {tiles.map((t) => (
                <div key={t.id} className={`abz-tile abz-${t.pos}`}>
                  <img className="fit-bg no-radius" src={photo(t.id)} alt="" aria-hidden="true" loading={t.pos === "center" ? "eager" : "lazy"} decoding="async" data-no-parallax />
                  <img className="fit-fg no-radius" src={photo(t.id)} alt="" loading={t.pos === "center" ? "eager" : "lazy"} decoding="async" data-no-parallax style={t.focus ? { objectPosition: t.focus } : undefined} />
                </div>
              ))}
            </div>
          ))}
        </div>
        <div ref={centerRef} className="abz-copy">
          {titles.map((t, i) => <Statement key={i} text={t} index={i} />)}
        </div>
      </div>
    </section>
  );
}
