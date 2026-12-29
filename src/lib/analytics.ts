import { isTestMode } from "@/lib/testMode";

/**
 * Google Tag Manager. Ziyaretçi izin vermeden hiçbir şey yüklenmez;
 * yerelde ve test paneli açıkken olay gönderilmez.
 */
const GTM_ID = "GTM-TB97HQXZ";
const CONSENT_KEY = "gec-analytics";
const CHANGE_EVENT = "gec-analytics-change";

export type Consent = "granted" | "denied" | null;

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

let loaded = false;

/* Google bu biçimi bekliyor: dizi değil, arguments nesnesi */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function gtag(..._args: unknown[]) {
  window.dataLayer ??= [];
  // eslint-disable-next-line prefer-rest-params
  window.dataLayer.push(arguments);
}

export function getConsent(): Consent {
  const value = window.localStorage.getItem(CONSENT_KEY);
  return value === "granted" || value === "denied" ? value : null;
}

export function onConsentChange(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
}

/** İzin verilmişse Google'ı yükler */
export function initAnalytics() {
  if (loaded || getConsent() !== "granted") return;
  if (process.env.NODE_ENV !== "production") return;
  loaded = true;
  gtag("js", new Date());
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`;
  document.head.append(script);
}

export function setConsent(value: "granted" | "denied") {
  window.localStorage.setItem(CONSENT_KEY, value);
  window.dispatchEvent(new Event(CHANGE_EVENT));
  initAnalytics();
}

export function track(name: string, params: Record<string, string | number> = {}) {
  if (loaded && !isTestMode()) gtag("event", name, params);
}
