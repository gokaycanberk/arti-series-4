"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

import { HOME_GAME_LOGOS } from "@/lib/homeGameLogos";

interface FloatingLogosProps {
  /** Intro bittikten sonra fizik döngüsünü başlat */
  active: boolean;
}

/** Her logonun fizik durumu (offset px) */
interface LogoState {
  /** Sürükleme / bırakma merkezi — geri çekilmez */
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  /** Bırakış sonrası kısa coast */
  vx: number;
  vy: number;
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
  lastClientX: number;
  lastClientY: number;
  lastMoveT: number;
}

const ROT_SPRING = 3.6;
const ROT_DAMPING = 2.2;
const RAMP_SECONDS = 2;
/** Bırakış fırlatması — çok hafif */
const THROW_SCALE = 0.16;
const MAX_THROW = 220; // px/s
const THROW_DAMPING = 5.5;
const THROW_SPIN = 0.008;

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
    lastClientX: 0,
    lastClientY: 0,
    lastMoveT: 0,
  };
}

function floatOffset(
  s: LogoState,
  elapsed: number,
  ramp: number,
): { fx: number; fy: number; fr: number } {
  return {
    fx: ramp * s.ampX * Math.sin(s.freqX * elapsed + s.phaseX),
    fy: ramp * s.ampY * Math.sin(s.freqY * elapsed + s.phaseY),
    fr: ramp * s.ampRot * Math.sin(s.freqRot * elapsed + s.phaseRot),
  };
}

export default function FloatingLogos({ active }: FloatingLogosProps) {
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const statesRef = useRef<LogoState[]>(
    HOME_GAME_LOGOS.map((_, i) => makeState(i)),
  );
  const draggingRef = useRef<number | null>(null);
  const dragPointerIdRef = useRef<number | null>(null);
  const topZRef = useRef(HOME_GAME_LOGOS.length);
  const rafRef = useRef<number | null>(null);
  const elapsedRef = useRef(0);
  const rampRef = useRef(0);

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
      const ramp = clamp(elapsed / RAMP_SECONDS, 0, 1);
      elapsedRef.current = elapsed;
      rampRef.current = ramp;

      for (let i = 0; i < states.length; i++) {
        const s = states[i]!;
        const { fx, fy, fr } = floatOffset(s, elapsed, ramp);

        if (draggingRef.current !== i) {
          if (Math.abs(s.vx) > 0.5 || Math.abs(s.vy) > 0.5) {
            s.baseX += s.vx * dt;
            s.baseY += s.vy * dt;
            s.vx *= Math.exp(-THROW_DAMPING * dt);
            s.vy *= Math.exp(-THROW_DAMPING * dt);
            if (Math.abs(s.vx) < 0.5) s.vx = 0;
            if (Math.abs(s.vy) < 0.5) s.vy = 0;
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

      const now = performance.now();
      const dt = (now - s.lastMoveT) / 1000;
      if (dt > 0.001 && dt < 0.08) {
        s.vx = (e.clientX - s.lastClientX) / dt;
        s.vy = (e.clientY - s.lastClientY) / dt;
      }
      s.lastClientX = e.clientX;
      s.lastClientY = e.clientY;
      s.lastMoveT = now;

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

      const { fx, fy } = floatOffset(s, elapsedRef.current, rampRef.current);
      s.baseX = s.x - fx;
      s.baseY = s.y - fy;
      s.vx = clamp(s.vx * THROW_SCALE, -MAX_THROW, MAX_THROW);
      s.vy = clamp(s.vy * THROW_SCALE, -MAX_THROW, MAX_THROW);
      s.vrot += clamp(s.vx * THROW_SPIN, -40, 40);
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

      s.grabX = s.x;
      s.grabY = s.y;
      s.grabClientX = e.clientX;
      s.grabClientY = e.clientY;
      s.lastClientX = e.clientX;
      s.lastClientY = e.clientY;
      s.lastMoveT = performance.now();
      s.vx = 0;
      s.vy = 0;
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
            left: layer.left,
            top: layer.top,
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
