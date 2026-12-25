/**
 * Test modu — yerelde her zaman açık, canlı derlemede kapalı.
 * Bir önizleme derlemesinde açmak için: NEXT_PUBLIC_TEST_MODE=1
 */
export const TEST_MODE =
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

/** Açıksa oyun giriş kartındaki PLAY! beklenmeden geçilir */
export function getTestAutoPlay(): boolean {
  return TEST_MODE && window.sessionStorage.getItem(AUTO_PLAY_KEY) === "1";
}

export function setTestAutoPlay(enabled: boolean) {
  window.sessionStorage.setItem(AUTO_PLAY_KEY, enabled ? "1" : "0");
}
