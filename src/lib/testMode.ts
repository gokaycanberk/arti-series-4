/** YAYINDAN ÖNCE false YAP — test paneli canlı adreste de görünür */
const TEST_ON_LIVE: boolean = true;

/** Test modu — yerelde her zaman açık */
export const TEST_MODE =
  TEST_ON_LIVE ||
  process.env.NODE_ENV === "development" ||
  process.env.NEXT_PUBLIC_TEST_MODE === "1";

const FINISH_EVENT = "gec-test-finish-round";
const AUTO_PLAY_KEY = "gec-test-auto-play";

/** Oynanan turun süresini bitirir; tur doğal akışıyla puanlanır */
export function requestFinishRound() {
  window.dispatchEvent(new Event(FINISH_EVENT));
}

export function onFinishRound(handler: () => void) {
  window.addEventListener(FINISH_EVENT, handler);
  return () => window.removeEventListener(FINISH_EVENT, handler);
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
  return TEST_MODE && window.sessionStorage.getItem(AUTO_PLAY_KEY) === "1";
}

export function setTestAutoPlay(enabled: boolean) {
  window.sessionStorage.setItem(AUTO_PLAY_KEY, enabled ? "1" : "0");
}
