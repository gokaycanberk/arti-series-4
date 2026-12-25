"use client";

import { useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";

import {
  MARATHON_MAIN_GAMES,
  marathonAvatarPercent,
  marathonSubdivisions,
} from "@/lib/marathon";
import { SHELL_STROKE } from "@/lib/gameShellLayout";
import { useGameStore } from "@/stores/gameStore";

interface MarathonProgressBarProps {
  /** Tamamlanan maraton adımı (0 … totalSteps) */
  step: number;
}

const BAR_HEIGHT = 12;
const AVATAR_SIZE = 42;
/** Figma: oyun içi küçük ayırıcı — bar yüksekliğinin yarısı, ortada */
const INNER_TICK_HEIGHT = 6;
const ADVANCE_DURATION = 0.5;

/** Ekran açılırken avatar soldan kayarak gelir; dolgu da onu izler */
const AVATAR_X_VAR = "--gs-avatar-x";

export function setAvatarEntranceX(avatar: HTMLElement, x: number) {
  gsap.set(avatar, { x });
  avatar.parentElement?.style.setProperty(AVATAR_X_VAR, `${x}px`);
}

function fillClip(percent: number) {
  return `inset(0 calc(${100 - percent}% - var(${AVATAR_X_VAR}, 0px)) 0 0)`;
}

export function MarathonProgressBar({ step }: MarathonProgressBarProps) {
  const avatarFaceSrc = useGameStore((s) => s.avatarFaceSrc);
  const target = marathonAvatarPercent(step);
  const [initial] = useState(target);
  const fillRef = useRef<HTMLDivElement>(null);
  const avatarRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef({ percent: initial });

  // Dolgu ve avatar aynı karede, tek değerden ilerler. Ayrı CSS geçişlerinde
  // tarayıcı dolguyu önden götürüyordu.
  useLayoutEffect(() => {
    const progress = progressRef.current;
    if (progress.percent === target) return;
    const tween = gsap.to(progress, {
      percent: target,
      duration: ADVANCE_DURATION,
      ease: "power2.inOut",
      onUpdate: () => {
        if (fillRef.current) {
          fillRef.current.style.clipPath = fillClip(progress.percent);
        }
        if (avatarRef.current) {
          avatarRef.current.style.left = `${progress.percent}%`;
        }
      },
    });
    return () => {
      tween.kill();
    };
  }, [target]);

  return (
    <div
      className="relative w-full"
      style={{ height: AVATAR_SIZE, paddingTop: (AVATAR_SIZE - BAR_HEIGHT) / 2 }}
    >
      <div
        className="relative flex w-full"
        style={{
          height: BAR_HEIGHT,
          border: SHELL_STROKE,
          background: "transparent",
        }}
      >
        {/* İlerleme dolgusu — gradient tüm bar boyunca sabit, sadece
            tamamlanan kısım açığa çıkar (kalan kısım transparan) */}
        <div
          ref={fillRef}
          className="pointer-events-none absolute inset-0"
          style={{
            background: "linear-gradient(90deg, #DAE7FF 0%, #95A8D2 100%)",
            clipPath: fillClip(initial),
          }}
        />

        {/* 5 ana oyun segmenti — eşit genişlik */}
        {Array.from({ length: MARATHON_MAIN_GAMES }).map((_, segmentIndex) => {
          const subs = marathonSubdivisions(segmentIndex);

          return (
            <div
              key={segmentIndex}
              className="relative min-w-0 flex-1"
              style={{ height: "100%" }}
            >
              {/* Oyun içi ayırıcı — aynı oyunun birden fazla turu varsa */}
              {subs > 1 &&
                Array.from({ length: subs - 1 }).map((__, divIndex) => (
                  <div
                    key={divIndex}
                    className="pointer-events-none absolute top-1/2"
                    style={{
                      left: `${((divIndex + 1) / subs) * 100}%`,
                      width: 1,
                      height: INNER_TICK_HEIGHT,
                      backgroundColor: "#1A1A1A",
                      transform: "translate(-0.5px, -50%)",
                    }}
                  />
                ))}
            </div>
          );
        })}

        {/* (2) Oyunlar arası ayırıcı — tam yükseklik */}
        {Array.from({ length: MARATHON_MAIN_GAMES - 1 }).map((_, i) => (
          <div
            key={`game-${i}`}
            className="pointer-events-none absolute top-0 bottom-0"
            style={{
              left: `${((i + 1) / MARATHON_MAIN_GAMES) * 100}%`,
              width: 1,
              backgroundColor: "#1A1A1A",
              transform: "translateX(-0.5px)",
            }}
          />
        ))}
      </div>

      <div
        ref={avatarRef}
        id="gs-progress-avatar"
        className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{ left: `${initial}%` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- GSAP progress avatar */}
        <img
          src={avatarFaceSrc}
          alt=""
          className="rounded-full bg-[#E5E5E5]"
          style={{
            width: AVATAR_SIZE,
            height: AVATAR_SIZE,
            border: SHELL_STROKE,
            boxSizing: "border-box",
          }}
        />
      </div>
    </div>
  );
}
