"use client";

import { useSyncExternalStore } from "react";

import { getConsent, onConsentChange, setConsent } from "@/lib/analytics";

const BUTTON =
  "flex-1 cursor-pointer border border-[#1A1A1A] py-1.5 leading-none hover:bg-[#1A1A1A] hover:text-[#E5E5E5]";

/** Ana sayfada, karar verilene kadar görünür */
export function CookieConsent() {
  const consent = useSyncExternalStore(
    onConsentChange,
    getConsent,
    () => "denied" as const,
  );
  if (consent !== null) return null;

  return (
    <div
      role="region"
      aria-label="Cookies"
      className="site-chrome-credit fixed bottom-12 left-1/2 z-60 w-[230px] -translate-x-1/2 border border-[#1A1A1A] bg-[#E5E5E5] p-2 font-planc text-[10px] font-[450] leading-[1.35] text-[#1A1A1A] md:bottom-6 md:left-[var(--side-inset)] md:translate-x-0"
    >
      <p>
        We’d like to use analytics cookies to see how many good eyes join the
        club. Is that okay?
      </p>
      <div className="mt-1.5 flex gap-1.5">
        <button type="button" className={BUTTON} onClick={() => setConsent("denied")}>
          No thanks
        </button>
        <button type="button" className={BUTTON} onClick={() => setConsent("granted")}>
          Okay
        </button>
      </div>
    </div>
  );
}
