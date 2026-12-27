/**
 * Ses katmanının aç/kapa durumu. Seslerin kendisi, seviyeleri ve zamanlaması
 * `public/goodeyeclub_sound.js` içinde; o dosya ekrandaki yazıları izleyerek
 * çalışır (ör. "YOU SCORED", "SPEED BONUS!"), yazı değişirse sesi de susar.
 */
declare global {
  interface Window {
    GECSound?: { mute: (muted: boolean) => void };
  }
}

const MUTE_KEY = "gec-muted";

let muted = false;
const listeners = new Set<() => void>();

/** Sekme arkadayken de susar: telefonda müzik çalmaya devam etmesin */
export function applySound() {
  window.GECSound?.mute(muted || document.hidden);
}

export function isMuted() {
  return muted;
}

export function setMuted(next: boolean) {
  muted = next;
  window.localStorage.setItem(MUTE_KEY, next ? "1" : "0");
  applySound();
  listeners.forEach((listener) => listener());
}

export function onMuteChange(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Site açılınca bir kez: kayıtlı tercih, M tuşu, sekme değişimi */
export function initSound() {
  muted = window.localStorage.getItem(MUTE_KEY) === "1";
  applySound();
  listeners.forEach((listener) => listener());

  const onKey = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (e.target instanceof Element && e.target.closest("input, textarea")) return;
    if (e.key.toLowerCase() === "m") setMuted(!muted);
  };
  window.addEventListener("keydown", onKey);
  document.addEventListener("visibilitychange", applySound);
  return () => {
    window.removeEventListener("keydown", onKey);
    document.removeEventListener("visibilitychange", applySound);
  };
}
