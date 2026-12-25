"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

/** Tarayıcıların sayfa zoom kademeleri */
const ZOOM_STEPS = [
  0.25, 0.3, 0.33, 0.5, 0.67, 0.75, 0.8, 0.85, 0.9, 1, 1.1, 1.15, 1.2, 1.25,
  1.3, 1.5, 1.7, 1.75, 2, 2.4, 2.5, 3, 4, 5,
];
/** Zoom'suz ekranların piksel oranları (Mac 1/2, Windows %125–%350) */
const SCREEN_RATIOS = [1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 3, 3.5, 4];
/** Engellenen denemeden sonra uyarının ekranda kalma süresi */
const WARNING_MS = 1400;

function isNear(value: number, target: number, tolerance: number) {
  return Math.abs(value / target - 1) <= tolerance;
}

/** Safari sayfa zoom'unda devicePixelRatio'yu değiştirmez */
function isSafari() {
  return (
    "GestureEvent" in window && !/Chrome|Chromium|CriOS/.test(navigator.userAgent)
  );
}

/**
 * Sayfa zoom'u (1.1 = %110). Pencere/içerik genişliği oranından okunur; yan
 * panel veya geliştirici araçları da bu oranı bozduğu için piksel oranıyla
 * doğrulanır. Emin olunamazsa 1 döner.
 */
export function readPageZoom(): number {
  if (window.outerWidth <= 0 || window.innerWidth <= 0) return 1;
  const ratio = window.outerWidth / window.innerWidth;
  const dpr = window.devicePixelRatio;
  const safari = isSafari();

  let best = 1;
  let bestError = Infinity;
  for (const step of ZOOM_STEPS) {
    if (!isNear(ratio, step, 0.04)) continue;
    if (!safari && !SCREEN_RATIOS.some((s) => isNear(dpr / step, s, 0.012))) {
      continue;
    }
    const error = Math.abs(ratio / step - 1);
    if (error < bestError) {
      best = step;
      bestError = error;
    }
  }
  return best;
}

function pinchScale() {
  return window.visualViewport?.scale ?? 1;
}

interface PageZoomGuardOptions {
  /** Oyun oynanıyor — zoom denemesi uyarı gösterir */
  playing: boolean;
  /** Zoom değişince şekiller yeniden ölçeklensin mi (sonuç ekranında hayır) */
  live: boolean;
}

/**
 * Zoom'u engeller, engellenemeyeni etkisiz kılar.
 * - Trackpad / Ctrl+tekerlek / klavye / parmak: sayfa bağlıyken engellenir.
 * - Tarayıcı menüsü ya da önceden ayarlı %110 vb.: `shapeScale` ile telafi
 *   edilir; şekiller ekranda herkes için aynı boyda kalır, kimse suçlanmaz.
 */
export function usePageZoomGuard({ playing, live }: PageZoomGuardOptions) {
  const [attempted, setAttempted] = useState(false);
  const [zoomedIn, setZoomedIn] = useState(false);
  const [shapeScale, setShapeScale] = useState(1);
  const playingRef = useRef(playing);
  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  useLayoutEffect(() => {
    if (!live) return;
    const update = () => setShapeScale(1 / readPageZoom());
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [live]);

  // Engelleme
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;

    const block = (e: Event) => {
      // Parmakla zaten büyütülmüş geldiyse geri küçültebilsin
      if (pinchScale() > 1.01) return;
      e.preventDefault();
      if (!playingRef.current) return;
      setAttempted(true);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setAttempted(false), WARNING_MS);
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) block(e);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (["+", "-", "=", "_", "0"].includes(e.key)) block(e);
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 1 && e.cancelable) block(e);
    };

    const active = { passive: false } as const;
    window.addEventListener("wheel", onWheel, active);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("touchmove", onTouchMove, active);
    // Safari trackpad / iOS
    window.addEventListener("gesturestart", block, active);
    window.addEventListener("gesturechange", block, active);

    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("gesturestart", block);
      window.removeEventListener("gesturechange", block);
    };
  }, []);

  // Engellenemeyen ve telafi edilemeyen büyütme
  useEffect(() => {
    if (!playing) return;
    const base = {
      dpr: window.devicePixelRatio,
      width: window.innerWidth,
      zoom: readPageZoom(),
    };

    const evaluate = () => {
      // Pencere başka ekrana taşınınca da dpr değişir ama genişlik daralmaz
      const uncompensated =
        readPageZoom() === base.zoom &&
        window.devicePixelRatio > base.dpr * 1.04 &&
        window.innerWidth < base.width * 0.96;
      setZoomedIn(pinchScale() > 1.04 || uncompensated);
    };

    evaluate();
    const vv = window.visualViewport;
    vv?.addEventListener("resize", evaluate);
    window.addEventListener("resize", evaluate);
    return () => {
      vv?.removeEventListener("resize", evaluate);
      window.removeEventListener("resize", evaluate);
      setZoomedIn(false);
      setAttempted(false);
    };
  }, [playing]);

  return { isZoomed: playing && (attempted || zoomedIn), shapeScale };
}
