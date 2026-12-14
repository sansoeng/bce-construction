import { useState, type ReactNode } from "react";
import SiteHeader from "./SiteHeader";
import Footer from "./Footer";
import FluidCursor from "./FluidCursor";
import QuoteCta from "./QuoteCta";
import ArrowButton from "./ArrowButton";
import { Turnstile } from "./turnstile";
import { submitLead } from "./leads";
import { offerings } from "./company";
import SubmissionFeedback from "./SubmissionFeedback";
import { siteSettings } from "./siteSettings";
import { usePageSetup } from "./usePageSetup";

const phones = siteSettings.contact.phones;
const tel = (n: string) => `tel:+855${n.replace(/\s/g, "").slice(1)}`;
const MAPS = "https://www.google.com/maps/search/?api=1&query=13.089151,103.175630";

const iconProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

const PhoneIcon = () => (
  <svg {...iconProps} className="size-4">
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
  </svg>
);

const MailIcon = () => (
  <svg {...iconProps} className="size-4">
    <rect width="20" height="16" x="2" y="4" rx="2" />
    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
  </svg>
);

const TelegramIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="size-4" aria-hidden>
    <path d="m20.665 3.717-17.73 6.837c-1.21.486-1.203 1.161-.222 1.462l4.552 1.42 10.532-6.645c.498-.303.953-.14.579.192l-8.533 7.701h-.002l-.313 4.693c.46 0 .663-.211.921-.46l2.211-2.15 4.6 3.4c.847.468 1.458.226 1.67-.783l3.015-14.2c.31-1.24-.473-1.8-1.27-.927z" />
  </svg>
);

const PinIcon = () => (
  <svg {...iconProps} className="size-4">
    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
);

const ClockIcon = () => (
  <svg {...iconProps} className="size-3.5">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);

/** A soft grey panel; on hover only the panel itself eases in and out, the copy inside stays crisp. */
function ChannelCard({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div
      className="box-24 group relative isolate rounded-[24px] p-6"
      style={{ WebkitCornerSmoothing: "60%", cornerSmoothing: "60%" } as Record<string, string>}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 rounded-[24px] bg-[#F8F8F9] transition-transform duration-300 ease-in-out group-hover:scale-[1.02]"
        style={{ WebkitCornerSmoothing: "60%", cornerSmoothing: "60%" } as Record<string, string>}
      />
      <div className="flex items-center gap-2 mb-4">
        <span className="text-[#111]/45">{icon}</span>
        <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#111]/45">{label}</span>
      </div>
      {children}
    </div>
  );
}

export default function ContactPage() {
  usePageSetup("Contact BCE — Construction Company in Battambang");

  // The old /quote page linked here with ?service=<slug>; keep that selection.
  const requestedService = new URLSearchParams(location.search).get("service") ?? "";
  const [form, setForm] = useState<Record<string, string>>(() => ({
    service: offerings.some((business) => business.slug === requestedService) ? requestedService : "",
  }));
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [token, setToken] = useState("");
  const [turnstileKey, setTurnstileKey] = useState(0);
  const [invalid, setInvalid] = useState<string[]>([]);

  const set =
    (key: string) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      setForm((value) => ({ ...value, [key]: event.target.value }));
      setInvalid((prev) => prev.filter((x) => x !== key));
    };

  // Bring a failed submit to the first unanswered field, clear of the fixed header.
  const scrollToField = (el: HTMLElement | null) => {
    if (!el) return;
    const lenis = (window as unknown as { __lenis?: { scrollTo: (t: HTMLElement, o?: object) => void } | null }).__lenis;
    if (lenis) lenis.scrollTo(el, { offset: -140 });
    else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 140, behavior: "smooth" });
  };

  const reset = () => {
    setForm({});
    setError("");
    setSent(false);
    setToken("");
    setTurnstileKey((key) => key + 1);
    setInvalid([]);
  };

  const canSend = Boolean(
    form.name?.trim() && form.phone?.trim() && form.service?.trim() && form.message?.trim(),
  );

  const serviceLabel =
    form.service === "general"
      ? "General enquiry"
      : offerings.find((business) => business.slug === form.service)?.name ?? "";

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!siteSettings.features.leadsEnabled)
      return setError("Online requests are temporarily paused. Please call 012 932 700.");
    const missing: string[] = [];
    if (!form.name?.trim()) missing.push("name");
    if (!form.phone?.trim()) missing.push("phone");
    if (!form.service?.trim()) missing.push("service");
    if (!form.message?.trim()) missing.push("message");
    setInvalid(missing);
    if (missing.length) {
      setError("");
      requestAnimationFrame(() => {
        const input = document.getElementById(`contact-${missing[0]}`);
        scrollToField(input?.closest<HTMLElement>(".qf-field") ?? null);
        input?.focus({ preventScroll: true });
      });
      return;
    }
    if (!token) return setError("Please complete the security check before sending.");

    setError("");
    setSending(true);
    try {
      await submitLead({
        kind: "contact",
        name: form.name,
        phone: form.phone,
        email: form.email,
        service: serviceLabel,
        message: form.message,
        summary: `BCE contact request\n\nService: ${serviceLabel}\nName: ${form.name}\nPhone: ${form.phone}\nEmail: ${form.email ?? ""}\n\n${form.message}`,
        website: form.website ?? "",
        turnstileToken: token,
      });
      setSent(true);
      setForm({});
      setToken("");
      setTurnstileKey((key) => key + 1);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "We could not send your message. Please call 012 932 700 or message us on Telegram.",
      );
      setToken("");
      setTurnstileKey((key) => key + 1);
    } finally {
      setSending(false);
    }
  };

  const telegram = siteSettings.contact.telegram.replace(/^@/, "");
  const addressLines = siteSettings.contact.address.split(",").map((line) => line.trim()).filter(Boolean);

  return (
    <>
      <SiteHeader phones={phones} tel={tel} base="/" />
      <main className="relative z-[1] overflow-x-clip bg-white text-[#111]">
        <section className="site-pad max-w-[1000px] w-full mx-auto pt-28 sm:pt-36 lg:pt-44 pb-20 sm:pb-28">
          {/* Centered hero */}
          <div className="text-center max-w-[760px] mx-auto mb-10 sm:mb-14">
            <p className="mb-5 font-mono text-[14px] uppercase leading-[1.6] tracking-[0.02em] text-[#FB290E]">Get in touch</p>
            <h1 className="text-[34px] sm:text-[42px] md:text-[44px] font-semibold uppercase text-[#111] tracking-[-0.03em] leading-[1.12]">
              Contact us
            </h1>
            <p className="mt-4 sm:mt-5 text-[15px] sm:text-[17px] text-[#111]/60 leading-[1.55] max-w-[620px] mx-auto">
              Ready-mix concrete, piling, civil works or fleet hire — our team answers every day from Battambang.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 md:gap-4 lg:gap-6 items-start">
            {/* Direct channels */}
            <div className="md:col-span-5 flex flex-col gap-3.5 md:gap-4">
              <ChannelCard icon={<PhoneIcon />} label="Sales & Quotations hotlines">
                <div className="flex flex-col gap-1.5">
                  {phones.map((number) => (
                    <a
                      key={number}
                      href={tel(number)}
                      className="text-[17px] font-medium tracking-[-0.01em] text-[#111] hover:underline underline-offset-4 w-fit"
                    >
                      {number}
                    </a>
                  ))}
                </div>
                <p className="mt-3 text-[12.5px] text-[#111]/45">24/7 site pouring dispatch upon schedule</p>
                <p className="mt-2 text-[12.5px] leading-[1.55] text-[#111]/45">
                  Looking for a job? Applications go through{" "}
                  <a href="/careers" className="text-[#111] underline underline-offset-4 hover:text-[#FB290E]">
                    Careers &amp; Recruitment
                  </a>
                  .
                </p>
              </ChannelCard>

              <ChannelCard icon={<MailIcon />} label="Email">
                <a
                  href={`mailto:${siteSettings.contact.email}`}
                  className="text-[17px] font-medium text-[#111] break-all hover:underline underline-offset-4"
                >
                  {siteSettings.contact.email}
                </a>
              </ChannelCard>

              <ChannelCard icon={<TelegramIcon />} label="Telegram">
                <a
                  href={`https://t.me/${telegram}`}
                  target="_blank"
                  rel="noopener"
                  className="text-[17px] font-medium text-[#111] hover:underline underline-offset-4"
                >
                  @{telegram}
                </a>
                <p className="mt-3 text-[12.5px] text-[#111]/45">Direct chat &amp; quotations</p>
                <a
                  href={`https://t.me/${telegram}`}
                  target="_blank"
                  rel="noopener"
                  aria-label={`Scan or open Telegram @${telegram}`}
                  className="mt-4 inline-flex rounded-[14px] border border-[#111]/10 bg-white p-2.5 transition-colors hover:border-[#111]/25"
                >
                  <img
                    src="/Image/bce/telegram-qr.jpg"
                    alt={`Telegram QR code for @${telegram}`}
                    className="size-28 rounded-[8px] object-contain"
                    loading="lazy"
                  />
                </a>
              </ChannelCard>

              <ChannelCard icon={<PinIcon />} label="Head office">
                <address className="not-italic text-[16px] leading-[1.55] text-[#111]/75">
                  {addressLines.map((line) => (
                    <span key={line} className="block">
                      {line}
                    </span>
                  ))}
                </address>
                <a
                  href={MAPS}
                  target="_blank"
                  rel="noopener"
                  className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#111] hover:underline underline-offset-4"
                >
                  <span>Get directions</span>
                  <svg viewBox="0 0 16 16" className="size-3 fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M4 12L12 4M6 4h6v6" />
                  </svg>
                </a>
                <div className="mt-4 flex items-center gap-1.5 text-[12.5px] text-[#111]/50">
                  <ClockIcon />
                  <span>{siteSettings.contact.hours}</span>
                </div>
              </ChannelCard>
            </div>

            {/* Message form */}
            <div className="md:col-span-7">
              <div
                className="box-24 rounded-[24px] bg-[#F8F8F9] p-6 sm:p-8 shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
                style={{ WebkitCornerSmoothing: "60%", cornerSmoothing: "60%" } as Record<string, string>}
              >
                  <form onSubmit={send} noValidate>
                    <h2 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.02em] text-[#111]">
                      Send us a message
                    </h2>
                    <p className="mt-2 mb-6 text-[16px] text-[#111]/55 leading-[1.55]">
                      Tell us what you need and our team will come back to you.
                    </p>

                    <div className="flex flex-col gap-4">
                      {invalid.length > 0 && (
                        <p className="qf-error" role="alert">Please complete the highlighted fields.</p>
                      )}
                      <label className={`qf-field${invalid.includes("name") ? " is-invalid" : ""}`}>
                        <span className="qf-label">Your name *</span>
                        <input
                          id="contact-name"
                          type="text"
                          autoComplete="name"
                          value={form.name ?? ""}
                          onChange={set("name")}
                          placeholder="Somchai Meas"
                          className="qf-input"
                          aria-invalid={invalid.includes("name") || undefined}
                        />
                      </label>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <label className={`qf-field${invalid.includes("phone") ? " is-invalid" : ""}`}>
                          <span className="qf-label">Phone *</span>
                          <input
                            id="contact-phone"
                            type="tel"
                            autoComplete="tel"
                            value={form.phone ?? ""}
                            onChange={set("phone")}
                            placeholder="012 932 700"
                            className="qf-input"
                            aria-invalid={invalid.includes("phone") || undefined}
                          />
                        </label>
                        <label className="qf-field">
                          <span className="qf-label">Email address</span>
                          <input
                            type="email"
                            autoComplete="email"
                            value={form.email ?? ""}
                            onChange={set("email")}
                            placeholder="you@company.com"
                            className="qf-input"
                          />
                        </label>
                      </div>

                      <label className={`qf-field${invalid.includes("service") ? " is-invalid" : ""}`}>
                        <span className="qf-label">Business service *</span>
                        <select
                          id="contact-service"
                          value={form.service ?? ""}
                          onChange={set("service")}
                          className="qf-input"
                          aria-invalid={invalid.includes("service") || undefined}
                        >
                          <option value="">Select a service…</option>
                          {offerings.map((business) => (
                            <option key={business.slug} value={business.slug}>
                              {business.name}
                            </option>
                          ))}
                          <option value="general">General enquiry</option>
                        </select>
                      </label>

                      <label className={`qf-field${invalid.includes("message") ? " is-invalid" : ""}`}>
                        <span className="qf-label">Message *</span>
                        <textarea
                          id="contact-message"
                          rows={5}
                          value={form.message ?? ""}
                          onChange={set("message")}
                          placeholder="How can we help?"
                          className="qf-input qf-textarea"
                          aria-invalid={invalid.includes("message") || undefined}
                        />
                      </label>

                      {/* Honeypot: hidden from people, tempting to bots. */}
                      <label className="sr-only" aria-hidden>
                        Website
                        <input
                          type="text"
                          tabIndex={-1}
                          autoComplete="off"
                          value={form.website ?? ""}
                          onChange={set("website")}
                        />
                      </label>

                      <Turnstile onToken={setToken} resetKey={turnstileKey} action="contact" />

                      {error && <p className="text-[13.5px] text-[#b3261e] leading-[1.5]">{error}</p>}

                      <ArrowButton
                        type="submit"
                        theme="black"
                        label={sending ? "Sending…" : "Send message"}
                        className="mt-2 self-start contact-send"
                        disabled={sending || !canSend}
                      />
                      <p className="max-w-[34rem] text-[13px] leading-[1.6] text-[#111]/45">
                        By sending this message you agree to our{" "}
                        <a href="/privacy" className="underline underline-offset-4 hover:text-[#111]">Privacy policy</a>.
                      </p>
                    </div>
                  </form>
              </div>
              <SubmissionFeedback
                sending={sending}
                open={sent}
                title="Message sent"
                message="Thank you. Our team will be in touch shortly."
                buttonLabel="Send another message"
                onClose={reset}
              />
            </div>
          </div>
        </section>

        <QuoteCta href="/contact" />
        <Footer phones={phones} tel={tel} base="/" />
        <FluidCursor />
      </main>
    </>
  );
}
