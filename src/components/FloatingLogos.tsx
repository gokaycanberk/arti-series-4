"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

import { HOME_GAME_LOGOS } from "@/lib/homeGameLogos";
import { useIsPhone } from "@/lib/useIsPhone";

interface FloatingLogosProps {
  /** Intro bittikten sonra fizik döngüsünü başlat */
  active: boolean;
}

/** Her logonun fizik durumu (offset px) */
interface LogoState {
  /** Bırakıldığı nokta — süzülme bunun etrafında sürer, geri çekilmez */
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  /** Fırlatma sonrası kalan hız (px/s) */
  vx: number;
  vy: number;
  /** Süzülmenin (yeniden) başladığı an — genlik buradan yumuşakça açılır */
  floatStart: number;
  rot: number;
  vrot: number;
  ampX: number;
  ampY: number;
  ampRot: number;
  freqX: number;
  freqY: number;
  freqRot: number;
  phaseX: number;
  phaseY: number;
  phaseRot: number;
  grabX: number;
  grabY: number;
  grabClientX: number;
  grabClientY: number;
}

const ROT_SPRING = 3.6;
const ROT_DAMPING = 2.2;
const RAMP_SECONDS = 2;
/** Telefonda süzülme daralır — ovaller metnin üstüne gelmesin */
const PHONE_FLOAT_SCALE = 0.5;

/** Fırlatma — bırakınca hıza göre en fazla ~2 cm daha süzülür, geri dönmez */
const THROW_MAX_PX = 80;
/** Bu hızda (px/s) menzilin yaklaşık %63'üne ulaşılır */
const THROW_SPEED_REF = 1400;
/** Yavaşlama süresi sabiti (sn) — büyüdükçe daha "boşlukta" durur */
const THROW_TAU = 0.4;
/** Yatay fırlatmanın dönüşe katkısı */
const THROW_SPIN = 0.06;
/** Bırakma hızı son bu kadar ms'lik hareketten ölçülür */
const THROW_SAMPLE_MS = 80;

interface PointerSample {
  x: number;
  y: number;
  t: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Determinist başlangıç — hydration uyumsuzluğunu önlemek için index tabanlı */
function makeState(index: number): LogoState {
  const seed = index + 1;
  return {
    baseX: 0,
    baseY: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    floatStart: 0,
    rot: 0,
    vrot: 0,
    ampX: 18 + (seed % 3) * 7,
    ampY: 22 + (seed % 4) * 6,
    ampRot: 1.6 + (seed % 3) * 0.7,
    freqX: 0.22 + (seed % 5) * 0.03,
    freqY: 0.18 + (seed % 4) * 0.035,
    freqRot: 0.16 + (seed % 3) * 0.04,
    phaseX: seed * 1.7,
    phaseY: seed * 2.3,
    phaseRot: seed * 0.9,
    grabX: 0,
    grabY: 0,
    grabClientX: 0,
    grabClientY: 0,
  };
}

function floatOffset(
  s: LogoState,
  elapsed: number,
  scale: number,
): { fx: number; fy: number; fr: number } {
  const ramp = clamp((elapsed - s.floatStart) / RAMP_SECONDS, 0, 1);
  const rotRamp = clamp(elapsed / RAMP_SECONDS, 0, 1);
  return {
    fx: scale * ramp * s.ampX * Math.sin(s.freqX * elapsed + s.phaseX),
    fy: scale * ramp * s.ampY * Math.sin(s.freqY * elapsed + s.phaseY),
    fr: rotRamp * s.ampRot * Math.sin(s.freqRot * elapsed + s.phaseRot),
  };
}

export default function FloatingLogos({ active }: FloatingLogosProps) {
  const isPhone = useIsPhone();
  const floatScaleRef = useRef(1);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const statesRef = useRef<LogoState[]>(
    HOME_GAME_LOGOS.map((_, i) => makeState(i)),
  );
  const draggingRef = useRef<number | null>(null);
  const dragPointerIdRef = useRef<number | null>(null);
  const topZRef = useRef(HOME_GAME_LOGOS.length);
  const rafRef = useRef<number | null>(null);
  const elapsedRef = useRef(0);
  const samplesRef = useRef<PointerSample[]>([]);

  useEffect(() => {
    floatScaleRef.current = isPhone ? PHONE_FLOAT_SCALE : 1;
  }, [isPhone]);

  useEffect(() => {
    if (!active) return;

    const states = statesRef.current;
    let last = performance.now();
    let elapsed = 0;

    const apply = (i: number) => {
      const el = itemRefs.current[i];
      const s = states[i];
      const layer = HOME_GAME_LOGOS[i];
      if (!el || !s || !layer) return;
      el.style.transform = `translate3d(${s.x.toFixed(2)}px, ${s.y.toFixed(
        2,
      )}px, 0) rotate(${(layer.rotate + s.rot).toFixed(3)}deg)`;
    };

    const tick = (now: number) => {
      const dt = clamp((now - last) / 1000, 0, 0.05);
      last = now;
      elapsed += dt;
      elapsedRef.current = elapsed;

      for (let i = 0; i < states.length; i++) {
        const s = states[i]!;
        const { fx, fy, fr } = floatOffset(s, elapsed, floatScaleRef.current);

        if (draggingRef.current !== i) {
          if (s.vx !== 0 || s.vy !== 0) {
            const decay = Math.exp(-dt / THROW_TAU);
            s.baseX += s.vx * THROW_TAU * (1 - decay);
            s.baseY += s.vy * THROW_TAU * (1 - decay);
            s.vx *= decay;
            s.vy *= decay;
            if (Math.hypot(s.vx, s.vy) < 0.5) s.vx = s.vy = 0;
          }

          s.x = s.baseX + fx;
          s.y = s.baseY + fy;

          s.vrot += (ROT_SPRING * (fr - s.rot) - ROT_DAMPING * s.vrot) * dt;
          s.rot += s.vrot * dt;
        }

        apply(i);
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [active]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const i = draggingRef.current;
      if (i === null) return;
      if (
        dragPointerIdRef.current !== null &&
        e.pointerId !== dragPointerIdRef.current
      ) {
        return;
      }

      const s = statesRef.current[i];
      if (!s) return;

      s.x = s.grabX + (e.clientX - s.grabClientX);
      s.y = s.grabY + (e.clientY - s.grabClientY);
      samplesRef.current.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
      if (samplesRef.current.length > 32) samplesRef.current.shift();

      const el = itemRefs.current[i];
      const layer = HOME_GAME_LOGOS[i];
      if (el && layer) {
        el.style.transform = `translate3d(${s.x.toFixed(2)}px, ${s.y.toFixed(
          2,
        )}px, 0) rotate(${(layer.rotate + s.rot).toFixed(3)}deg)`;
      }
    };

    const onUp = (e: PointerEvent) => {
      const i = draggingRef.current;
      if (i === null) return;
      if (
        dragPointerIdRef.current !== null &&
        e.pointerId !== dragPointerIdRef.current
      ) {
        return;
      }

      const s = statesRef.current[i];
      const el = itemRefs.current[i];
      draggingRef.current = null;
      dragPointerIdRef.current = null;
      if (el) el.style.cursor = "grab";
      if (!s) return;

      // Bırakıldığı noktadan devam eder; süzülme sıfırdan yumuşakça açılır
      s.baseX = s.x;
      s.baseY = s.y;
      s.floatStart = elapsedRef.current;

      // Durup bırakılırsa pencerede hareket kalmaz → kayma olmaz
      const recent = samplesRef.current.filter(
        (p) => e.timeStamp - p.t <= THROW_SAMPLE_MS,
      );
      samplesRef.current = [];
      const first = recent[0];
      const end = recent[recent.length - 1];
      if (e.type !== "pointerup" || !first || !end || first === end) return;

      const dx = end.x - first.x;
      const dy = end.y - first.y;
      const dist = Math.hypot(dx, dy);
      if (dist === 0) return;
      const speed = (dist / Math.max(e.timeStamp - first.t, 8)) * 1000;
      const range = THROW_MAX_PX * (1 - Math.exp(-speed / THROW_SPEED_REF));
      s.vx = ((dx / dist) * range) / THROW_TAU;
      s.vy = ((dy / dist) * range) / THROW_TAU;
      s.vrot += s.vx * THROW_SPIN;
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, []);

  const onPointerDown =
    (i: number) => (e: React.PointerEvent<HTMLDivElement>) => {
      if (!active) return;
      e.preventDefault();
      e.stopPropagation();

      const s = statesRef.current[i];
      const el = e.currentTarget;
      if (!s) return;

      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* bazı tarayıcılarda capture opsiyonel */
      }

      draggingRef.current = i;
      dragPointerIdRef.current = e.pointerId;
      topZRef.current += 1;
      el.style.zIndex = String(topZRef.current);
      el.style.cursor = "grabbing";

      samplesRef.current = [];
      s.vx = 0;
      s.vy = 0;
      s.grabX = s.x;
      s.grabY = s.y;
      s.grabClientX = e.clientX;
      s.grabClientY = e.clientY;
    };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-visible">
      {HOME_GAME_LOGOS.map((layer, index) => (
        <div
          key={layer.id}
          ref={(el) => {
            itemRefs.current[index] = el;
          }}
          className="pointer-events-auto absolute will-change-transform"
          style={{
            left: isPhone ? layer.phone.x : layer.left,
            top: isPhone ? layer.phone.y : layer.top,
            translate: isPhone ? "-50% -50%" : undefined,
            width: layer.width,
            zIndex: index + 1,
            transformOrigin: "center center",
            transform: `rotate(${layer.rotate}deg)`,
            touchAction: "none",
            cursor: "grab",
            userSelect: "none",
            WebkitUserSelect: "none",
          }}
          onPointerDown={onPointerDown(index)}
        >
          <Image
            src={layer.src}
            alt={layer.alt}
            width={828}
            height={400}
            className="pointer-events-none h-auto w-full select-none"
            draggable={false}
            priority={active}
          />
        </div>
      ))}
    </div>
  );
}
