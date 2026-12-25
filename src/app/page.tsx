"use client";

import gsap from "gsap";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import FloatingLogos from "@/components/FloatingLogos";
import XmasLogo from "@/components/intro/XmasLogo";
import XmasSnow from "@/components/intro/XmasSnow";
import { SHELL_LOGO_HEIGHT, SHELL_LOGO_TOP } from "@/lib/gameShellLayout";
import { useIsPhone } from "@/lib/useIsPhone";
import { LOGO_ASPECT } from "@/components/intro/xmasIntroConfig";
import PressButton from "@/components/PressButton";

/**
 * Giriş yerleşimi — good-eye-club-giris.html (1440×900 sahne).
 * Aşağıdaki tüm px değerleri introScale ile çarpılır.
 */
const INTRO_SCENE_W = 1440;
const INTRO_SCENE_H = 900;
/** WELCOME + TO THE + logo bloğunun toplam yüksekliği (sahnede ortalı) */
const INTRO_BLOCK_H = 753;
/** Satır arası ve yazı ↔ logo boşluğu */
const INTRO_GAP = 29;
/** Boşluklar dışında kalan yükseklikte yazının payı */
const INTRO_TEXT_SHARE = 0.415;
/** Planc Bold büyük harf yüksekliği / font boyutu */
const PLANC_CAP_RATIO = 0.705;

const INTRO_ROOM = INTRO_BLOCK_H - INTRO_GAP * 2;
const INTRO_CAP = (INTRO_ROOM * INTRO_TEXT_SHARE) / 2;
const INTRO_FONT_PX = INTRO_CAP / PLANC_CAP_RATIO;
const INTRO_LOGO_H = INTRO_ROOM - INTRO_CAP * 2;
const INTRO_LOGO_W = INTRO_LOGO_H / LOGO_ASPECT;

/** Son konumlar — ekran merkezine göre (yazılarda baseline, logoda merkez) */
const INTRO_FINAL_Y = {
  welcome: -INTRO_BLOCK_H / 2 + INTRO_CAP,
  tothe: -INTRO_BLOCK_H / 2 + INTRO_CAP * 2 + INTRO_GAP,
  logo: (INTRO_BLOCK_H - INTRO_LOGO_H) / 2,
} as const;

/** Açılış ölçeği — eğik logoda şapkanın ucu ekrana sığacak kadar */
const INTRO_LOGO_START_SCALE = 1.05;

/** Artı işareti — açılışta logonun arkasında kalır */
const INTRO_PLUS_SIZE = 64;
const INTRO_PLUS_STROKE = 1.5;
const INTRO_PLUS_Y = INTRO_BLOCK_H / 2 - 40;

/** Sahne ekrana orantılı sığar */
function computeIntroScale(viewportW: number, viewportH: number): number {
  return Math.min(viewportW / INTRO_SCENE_W, viewportH / INTRO_SCENE_H);
}

/** Elemanın baseline'ının viewport y konumu (mevcut transform dahil) */
function measureBaselineY(el: HTMLElement): number {
  const marker = document.createElement("span");
  marker.style.cssText =
    "display:inline-block;width:0;height:0;vertical-align:baseline;";
  el.appendChild(marker);
  const top = marker.getBoundingClientRect().top;
  el.removeChild(marker);
  return top;
}

export default function HomePage() {
  const router = useRouter();
  const introRef = useRef<HTMLDivElement>(null);
  const welcomeRef = useRef<HTMLHeadingElement>(null);
  const totheRef = useRef<HTMLHeadingElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);
  const logoRimRef = useRef(0);
  const topLogoRef = useRef<HTMLImageElement>(null);
  const rotatingLineRef = useRef<HTMLDivElement>(null);

  const [introComplete, setIntroComplete] = useState(false);
  const [introScale, setIntroScale] = useState(1);
  const isPhone = useIsPhone();

  useLayoutEffect(() => {
    const update = () =>
      setIntroScale(computeIntroScale(window.innerWidth, window.innerHeight));
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  useEffect(() => {
    if (introComplete) {
      document.body.style.overflow = "";
      delete document.body.dataset.introActive;
      return;
    }
    document.body.style.overflow = "hidden";
    document.body.dataset.introActive = "true";
    return () => {
      document.body.style.overflow = "";
      delete document.body.dataset.introActive;
    };
  }, [introComplete]);

  useLayoutEffect(() => {
    if (introComplete) return;

    const intro = introRef.current;
    const welcome = welcomeRef.current;
    const tothe = totheRef.current;
    const logo = logoRef.current;
    const topLogo = topLogoRef.current;
    const rotatingLine = rotatingLineRef.current;
    if (!intro || !welcome || !tothe || !logo || !rotatingLine) return;

    document.body.style.overflow = "hidden";

    const centerStack = {
      left: "50%",
      top: "50%",
      xPercent: -50,
      yPercent: -50,
      y: 0,
    };

    gsap.set(welcome, centerStack);
    gsap.set(tothe, centerStack);
    gsap.set(logo, {
      ...centerStack,
      rotation: -25,
      scale: INTRO_LOGO_START_SCALE,
      transformOrigin: "center center",
      force3D: true,
    });
    gsap.set(rotatingLine, {
      rotation: 0,
      transformOrigin: "center center",
    });
    if (topLogo) {
      gsap.set(topLogo, { xPercent: -50, y: -140, opacity: 0 });
    }

    let cancelled = false;
    let tl: gsap.core.Timeline | null = null;

    /** Son y offset'leri — yazılar gerçek baseline ölçümüne göre oturtulur */
    const computeTargets = () => {
      const scale = computeIntroScale(window.innerWidth, window.innerHeight);
      // Panele göre ölç — sayfa geçişindeki (template.tsx) kayma sonucu bozmasın
      const panel = intro.getBoundingClientRect();
      const centerY = panel.top + panel.height / 2;
      return {
        welcomeY:
          centerY + INTRO_FINAL_Y.welcome * scale - measureBaselineY(welcome),
        totheY: centerY + INTRO_FINAL_Y.tothe * scale - measureBaselineY(tothe),
        logoY: INTRO_FINAL_Y.logo * scale,
      };
    };

    const build = async () => {
      try {
        await document.fonts?.ready;
      } catch {
        /* font API yoksa devam */
      }
      if (cancelled) return;

      const { welcomeY, totheY, logoY } = computeTargets();

      tl = gsap.timeline({ delay: 1.2 });

      tl.to(welcome, { y: welcomeY, duration: 2, ease: "power3.inOut" })
        .to(tothe, { y: totheY, duration: 2, ease: "power3.inOut" }, "<")
        .to(
          logo,
          { y: logoY, rotation: 0, scale: 1, duration: 2, ease: "power3.inOut" },
          "<",
        )
        .to(
          rotatingLine,
          { rotation: 90, duration: 2, ease: "power3.inOut" },
          "<",
        )
        .to({}, { duration: 1.5 })
        .to(intro, {
          y: "100vh",
          duration: 0.9,
          ease: "power2.inOut",
          onComplete: () => {
            document.body.style.overflow = "";
            setIntroComplete(true);
          },
        });

      // Ana logo yukarıdan iner — intro paneli aşağı kayarken belirir
      if (topLogo) {
        tl.to(
          topLogo,
          { y: 0, opacity: 1, duration: 0.9, ease: "power3.out" },
          "<",
        );
      }
    };

    build();

    return () => {
      cancelled = true;
      tl?.kill();
      document.body.style.overflow = "";
    };
  }, [introComplete, introScale]);

  // Header'ı gizle
  useEffect(() => {
    const header = document.querySelector("header");
    if (header instanceof HTMLElement) {
      header.style.display = "none";
    }
    return () => {
      if (header instanceof HTMLElement) {
        header.style.display = "";
      }
    };
  }, []);

  return (
    <div className="relative h-screen w-full overflow-hidden">
      {!introComplete && (
        <div
          ref={introRef}
          id="intro-section"
          className="fixed inset-0 z-50 overflow-hidden bg-black will-change-transform"
          aria-hidden={introComplete}
        >
          <div className="absolute inset-0 flex items-center justify-center">
            <XmasLogo
              ref={logoRef}
              rimRef={logoRimRef}
              id="intro-logo"
              className="pointer-events-none absolute left-1/2 top-1/2 z-10 max-w-none select-none will-change-transform"
              style={{
                width: `${INTRO_LOGO_W * introScale}px`,
                height: `${INTRO_LOGO_W * introScale * LOGO_ASPECT}px`,
                transform: `translate(-50%, -50%) rotate(-25deg) scale(${INTRO_LOGO_START_SCALE})`,
              }}
            />

            {/* Yazı grubu tek katman olarak logo ile difference alır;
                grup içinde WELCOME/TO THE birbiriyle etkileşmez */}
            <div
              className="absolute inset-0 z-20"
              style={{ mixBlendMode: "difference", isolation: "isolate" }}
            >
              <h1
                ref={welcomeRef}
                id="welcome-text"
                className="font-planc absolute left-1/2 top-1/2 select-none whitespace-nowrap text-center font-bold text-[#e4e4e4] will-change-transform"
                style={{
                  fontSize: `${INTRO_FONT_PX * introScale}px`,
                  lineHeight: 0.93,
                  letterSpacing: "0em",
                }}
              >
                WELCOME
              </h1>

              <h2
                ref={totheRef}
                id="tothe-text"
                className="font-planc absolute left-1/2 top-1/2 select-none whitespace-nowrap text-center font-bold text-[#e4e4e4] will-change-transform"
                style={{
                  fontSize: `${INTRO_FONT_PX * introScale}px`,
                  lineHeight: 0.93,
                  letterSpacing: "0em",
                }}
              >
                TO THE
              </h2>
            </div>
          </div>

          <div
            className="absolute left-1/2 flex items-center justify-center"
            style={{
              top: `calc(50% + ${INTRO_PLUS_Y * introScale}px)`,
              width: `${INTRO_PLUS_SIZE * introScale}px`,
              height: `${INTRO_PLUS_SIZE * introScale}px`,
              transform: "translate(-50%, -50%)",
            }}
          >
            <div
              id="vertical-line"
              className="absolute h-full bg-white"
              style={{ width: `${INTRO_PLUS_STROKE * introScale}px` }}
            />
            <div
              ref={rotatingLineRef}
              id="rotating-line"
              className="absolute h-full bg-white"
              style={{ width: `${INTRO_PLUS_STROKE * introScale}px` }}
            />
          </div>

          <XmasSnow logoRef={logoRef} rimRef={logoRimRef} />
        </div>
      )}

      <section className="relative z-1 h-screen w-full overflow-hidden bg-[#E8E8E8] px-6 py-24 md:px-10">
        {/* eslint-disable-next-line @next/next/no-img-element -- GSAP animates this logo directly */}
        <img
          ref={topLogoRef}
          src="/layers/goodeyelogo.gif"
          alt="Good Eye Club"
          className="pointer-events-none fixed left-1/2 z-40 select-none will-change-transform"
          style={{
            // Telefonda oyun sayfalarındaki logoyla aynı boy ve yer
            top: isPhone ? SHELL_LOGO_TOP : 20,
            width: isPhone ? "auto" : "clamp(86px, 10.5vw, 144px)",
            height: isPhone ? SHELL_LOGO_HEIGHT : "auto",
            maxWidth: "none",
            transform: "translateX(-50%)",
          }}
        />

        <FloatingLogos active={introComplete} />

        {/* z-index verme: buton (z-30) logoların (z-20) üstünde kalmalı */}
        <div className="pointer-events-none relative mx-auto flex min-h-[calc(100vh-12rem)] max-w-[500px] flex-col items-center justify-center gap-10 pt-16 text-center">
          <p className="text-sm leading-relaxed text-[#1A1A1A] md:text-base md:leading-[1.6]">
            Gorem ipsum dolor sit amet, consectetur adipiscing elit. Etiam eu
            turpis molestie, dictum est a, mattis tellus. Sed dignissim, metus
            nec fringilla accumsan, risus sem sollicitudin lacus, ut interdum t
            Aliquam in elementum tellus. Etiam eu turpis
          </p>

          <div className="pointer-events-auto relative z-30">
            <PressButton
              label="CHALLENGE ACCEPTED?"
              onClick={() => router.push("/onboarding")}
              width={260}
              height={44}
            />
          </div>
        </div>

        {/* Telefonda tek satır, ortada; bilgisayarda sağ altta iki satır */}
        <div className="fixed bottom-6 left-1/2 z-60 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap md:left-auto md:right-6 md:translate-x-0 md:flex-col md:items-end md:gap-0.5">
          <span className="text-[9px] text-[#999]">created by</span>
          <Link
            href="https://studyo.co"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="+Stüdyo"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.svg" alt="+Stüdyo" width={53} height={13} />
          </Link>
        </div>
      </section>
    </div>
  );
}
