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
  sendingMessage?: string;
  onClose: () => void;
};

/**
 * Shared popup modal used across Contact Us, Request a Quote, and Careers Apply.
 * Displays the processing spinner inside the popup card while sending, then transitions
 * the same icon badge into the confirmation checkmark once the submission succeeds.
 */
export default function SubmissionFeedback({
  sending,
  open,
  title,
  message,
  buttonLabel = "Done",
  sendingLabel = "Sending…",
  sendingMessage = "Please wait a moment.",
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
      aria-modal="true"
      aria-live="polite"
      onClick={!sending ? onClose : undefined}
    >
      <div
        className="w-full max-w-[440px] rounded-[24px] bg-[#F8F8F9] px-7 py-10 text-center text-[#111] shadow-2xl sm:px-10 sm:py-12"
        style={{ WebkitCornerSmoothing: "60%", cornerSmoothing: "60%" } as Record<string, string>}
        onClick={(event) => event.stopPropagation()}
      >
        <span className="mx-auto mb-5 flex size-12 items-center justify-center rounded-[12px] bg-[#111] text-white">
          {sending ? (
            <span
              className="size-5 animate-spin rounded-full border-2 border-white/25 border-t-white"
              aria-hidden
            />
          ) : (
            <svg viewBox="0 0 16 16" className="size-4 fill-none stroke-current" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M3 8l3.5 3.5L13 5" />
            </svg>
          )}
        </span>
        <h2 className="text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[#111] sm:text-[28px]">
          {translate(sending ? sendingLabel : title)}
        </h2>
        <p className="mx-auto mt-2.5 max-w-[320px] text-[16px] leading-[1.55] text-[#111]/60">
          {translate(sending ? sendingMessage : message)}
        </p>
        {!sending && (
          <button
            type="button"
            onClick={onClose}
            className="mt-7 inline-flex items-center justify-center rounded-full bg-[#111] px-7 py-3 text-[14px] font-medium text-white transition-colors hover:bg-black"
          >
            {translate(buttonLabel)}
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}
