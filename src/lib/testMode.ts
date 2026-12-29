/**
 * Test modu — yerelde her zaman açık. Canlıda kapalı: /onboarding#panel
 * adresinde doğru şifre girilince yalnızca o sekmede açılır.
 */
export const ALWAYS_TEST = process.env.NODE_ENV === "development";

const PANEL_KEY = "gec-panel-key";
const MODE_EVENT = "gec-test-mode";

/** Sunucunun doğruladığı şifre; panel açık değilse null */
export function getPanelKey(): string | null {
  return window.sessionStorage.getItem(PANEL_KEY);
}

export function isTestMode(): boolean {
  return ALWAYS_TEST || getPanelKey() !== null;
}

export function onTestModeChange(onChange: () => void) {
  window.addEventListener(MODE_EVENT, onChange);
  return () => window.removeEventListener(MODE_EVENT, onChange);
}

/** Şifre doğruysa test modunu açar */
export async function unlockTestMode(key: string): Promise<boolean> {
  const response = await fetch("/api/panel", {
    method: "POST",
    headers: { "x-panel-key": encodeURIComponent(key) },
  }).catch(() => null);
  if (!response?.ok) return false;
  window.sessionStorage.setItem(PANEL_KEY, key);
  window.dispatchEvent(new Event(MODE_EVENT));
  return true;
}

const FINISH_EVENT = "gec-test-finish-round";
const AUTO_PLAY_KEY = "gec-test-auto-play";

/** Oynanan turun süresini bitirir; tur doğal akışıyla puanlanır */
export function requestFinishRound() {
  window.dispatchEvent(new Event(FINISH_EVENT));
}

export function onFinishRound(handler: () => void) {
  const listener = () => {
    if (isTestMode()) handler();
  };
  window.addEventListener(FINISH_EVENT, listener);
  return () => window.removeEventListener(FINISH_EVENT, listener);
}

const PREVIEW_EVENT = "gec-test-preview-score";

/** Denenen puan skor kutusuna vardı — gerçek puana eklenmez */
export function previewScore(points: number) {
  window.dispatchEvent(new CustomEvent(PREVIEW_EVENT, { detail: points }));
}

export function onPreviewScore(handler: (points: number) => void) {
  const listener = (e: Event) => handler((e as CustomEvent<number>).detail);
  window.addEventListener(PREVIEW_EVENT, listener);
  return () => window.removeEventListener(PREVIEW_EVENT, listener);
}

/** Açıksa oyun giriş kartındaki PLAY! beklenmeden geçilir */
export function getTestAutoPlay(): boolean {
  return isTestMode() && window.sessionStorage.getItem(AUTO_PLAY_KEY) === "1";
}

export function setTestAutoPlay(enabled: boolean) {
  window.sessionStorage.setItem(AUTO_PLAY_KEY, enabled ? "1" : "0");
}
