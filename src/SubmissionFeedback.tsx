import { useEffect } from "react";
import { createPortal } from "react-dom";
import { translate } from "./i18n";

type SubmissionFeedbackProps = {
  sending: boolean;
  open: boolean;
  title: string;
  message: string;
  buttonLabel?: string;
  sendingLabel?: string;
  onClose: () => void;
};

/**
 * Shared loading spinner and confirmation popup modal used across Contact Us, Request a Quote, and Careers Apply.
 * Portaled to document.body above the fixed header (z-260) so the feedback is always centered and unobstructed.
 */
export default function SubmissionFeedback({
  sending,
  open,
  title,
  message,
  buttonLabel = "Done",
  sendingLabel = "Sending…",
  onClose,
}: SubmissionFeedbackProps) {
  useEffect(() => {
    if (!open || sending) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, sending, onClose]);

  if (!sending && !open) return null;
  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[260] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[3px]"
      role={sending ? "status" : "dialog"}
      aria-modal={!sending || undefined}
      aria-live="polite"
      onClick={!sending ? onClose : undefined}
    >
      {sending ? (
        <div
          className="flex flex-col items-center gap-4 rounded-[24px] bg-[#F8F8F9] px-10 py-8 text-center text-[#111] shadow-2xl"
          onClick={(event) => event.stopPropagation()}
        >
          <span
            className="size-10 animate-spin rounded-full border-2 border-[#111]/15 border-t-[#111]"
            aria-hidden
          />
          <p className="text-[15px] font-medium text-[#111]/75">{translate(sendingLabel)}</p>
        </div>
      ) : (
        <div
          className="w-full max-w-[440px] rounded-[24px] bg-[#F8F8F9] px-7 py-10 text-center text-[#111] shadow-2xl sm:px-10 sm:py-12"
          style={{ WebkitCornerSmoothing: "60%", cornerSmoothing: "60%" } as Record<string, string>}
          onClick={(event) => event.stopPropagation()}
        >
          <span className="mx-auto mb-5 flex size-12 items-center justify-center rounded-[12px] bg-[#111] text-white">
            <svg viewBox="0 0 16 16" className="size-4 fill-none stroke-current" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M3 8l3.5 3.5L13 5" />
            </svg>
          </span>
          <h2 className="text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[#111] sm:text-[28px]">
            {translate(title)}
          </h2>
          <p className="mx-auto mt-2.5 max-w-[320px] text-[16px] leading-[1.55] text-[#111]/60">
            {translate(message)}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="mt-7 inline-flex items-center justify-center rounded-full bg-[#111] px-7 py-3 text-[14px] font-medium text-white transition-colors hover:bg-black"
          >
            {translate(buttonLabel)}
          </button>
        </div>
      )}
    </div>,
    document.body,
  );
}
