"use client";

import gsap from "gsap";
import { useLayoutEffect, useMemo, useRef, useState } from "react";

import { SCORE_STACK_COLORS } from "@/components/games/scoreUtils";
import { SHELL_INK, SHELL_STROKE } from "@/lib/gameShellLayout";

const REST_COLOR = "#E5E5E5";
/** Makaradaki tam tur sayısı — sağdaki haneler biraz daha uzun döner */
const REEL_TURNS = 1;
const REEL_DURATION = 0.9;
/** Haneler soldan sağa sırayla durur */
const REEL_STAGGER = 0.13;

interface Tile {
  digit: number;
  color: string;
}

/** Üstte yeni rakam, altta eskisi; arada artan rakamlar renkli kutularda */
function buildReel(from: number, to: number, slot: number, seed: number): Tile[] {
  const steps =
    ((to - from + 10) % 10) + 10 * (REEL_TURNS + (slot >= 3 ? 1 : 0));
  const colors = SCORE_STACK_COLORS;
  let color = (seed * 7 + slot * 3) % colors.length;

  return Array.from({ length: steps + 1 }, (_, k) => {
    // Karışık görünür ama art arda aynı renk gelmez
    color =
      (color + 1 + ((seed + slot * 5 + k * k * 3) % (colors.length - 1))) %
      colors.length;
    const rest = k === 0 || k === steps;
    return {
      digit: (((to - k) % 10) + 10) % 10,
      color: rest ? REST_COLOR : colors[color]!,
    };
  });
}

function toDigits(value: number, count: number): number[] {
  return String(value).slice(-count).padStart(count, "0").split("").map(Number);
}

interface ScoreDigitsProps {
  value: number;
  count: number;
  fontSize: number;
}

/** Skor haneleri — puan artınca slot makinesi gibi döner, sonunda gri durur */
export function ScoreDigits({ value, count, fontSize }: ScoreDigitsProps) {
  const reelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [shown, setShown] = useState({ from: value, to: value });
  if (shown.to !== value) setShown({ from: shown.to, to: value });

  // Azalma (yeni maraton) dönmez, doğrudan yazılır
  const spinning = shown.to > shown.from;

  const reels = useMemo(() => {
    const to = toDigits(shown.to, count);
    if (!spinning) return to.map((digit) => [{ digit, color: REST_COLOR }]);
    const from = toDigits(shown.from, count);
    return to.map((digit, i) => buildReel(from[i]!, digit, i, shown.to));
  }, [shown, spinning, count]);

  useLayoutEffect(() => {
    const els = reelRefs.current.slice(0, reels.length);
    if (
      !spinning ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      gsap.set(els, { yPercent: 0 });
      return;
    }
    const tweens = els.map((el, i) =>
      gsap.fromTo(
        el,
        { yPercent: -100 * (reels[i]!.length - 1) },
        {
          yPercent: 0,
          duration: REEL_DURATION + i * REEL_STAGGER,
          ease: "power2.out",
        },
      ),
    );
    return () => tweens.forEach((tween) => tween.kill());
  }, [reels, spinning]);

  return reels.map((tiles, i) => (
    <div
      key={i}
      className="relative overflow-hidden"
      style={{
        height: "100%",
        borderRight: i < count - 1 ? SHELL_STROKE : undefined,
        backgroundColor: REST_COLOR,
        color: SHELL_INK,
        fontFamily: "var(--font-planc), serif",
        fontSize: `${fontSize}px`,
        fontWeight: 500,
        boxSizing: "border-box",
      }}
    >
      <div
        ref={(el) => {
          reelRefs.current[i] = el;
        }}
        className="absolute inset-0"
      >
        {tiles.map((tile, k) => (
          <div
            key={k}
            aria-hidden={k > 0}
            className="absolute left-0 flex h-full w-full items-center justify-center"
            style={{ top: `${k * 100}%`, backgroundColor: tile.color }}
          >
            {tile.digit}
          </div>
        ))}
      </div>
    </div>
  ));
}
