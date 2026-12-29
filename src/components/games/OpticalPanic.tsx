"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import gsap from "gsap";
import ArrowKeycap, { type ArrowKeycapHandle } from "@/components/ArrowKeycap";
import { GameDescBox, DESC_BOX_LEFT, DESC_BOX_TOP } from "@/components/GameDescBox";
import {
  ARROW_KEYCAP_BODY_H,
  ARROW_KEYCAP_BODY_W,
  ARROW_KEYCAP_GAP,
  DESC_BOX_WIDTH,
  PHONE_PANEL,
  SHELL_PANEL_INSET_X,
  SHELL_SCORE_PANEL_GAP,
  sideInsetPx,
} from "@/lib/gameShellLayout";
import { GameIntroOverlay } from "@/components/GameIntroOverlay";
import ScoreFlyPopup from "@/components/games/ScoreFlyPopup";
import {
  IDLE_SCORE_RATIO,
  scoreFromDistance,
  speedBonus,
} from "@/components/games/scoreUtils";
import {
  introPendingPhase,
  prepareGameContentHidden,
  runGameContentReveal,
  shouldSkipIntroCard,
} from "@/lib/gameIntro";
import { useGameIntroPlay } from "@/lib/useGameIntroPlay";
import { useIsPhone } from "@/lib/useIsPhone";
import { useSiteMenuOptional } from "@/components/site-menu";
import {
  OPTICAL_PANIC_FALL_SECONDS,
  pickOpticalPanicRound,
  type OpticalPanicRound,
} from "@/lib/opticalPanicWords";

interface OpticalPanicProps {
  gameKey: string;
  isPlaying: boolean;
  shellReady: boolean;
  onAnswer: (correct: boolean) => void;
  onGameStart: () => void;
  onIntroComplete: () => void;
  addRoundScore: (points: number) => void;
  onGameComplete?: () => void;
  /** Harf yere oturduğunda süreyi durdurmak için */
  endGame?: () => void;
  /** Maraton / test: 0=MIND, 1=HEART, 2=FLAIR */
  sequenceIndex?: number;
  attemptIndex?: number;
  round: number;
  timeLeft: number;
}

type Phase = "waiting" | "intro" | "playing" | "landed";

const WORD_BOTTOM = "14%";
/** Telefon — çizginin altında oklara yer açılır, kelime yukarı çıkar */
const PHONE_WORD_BOTTOM = "max(168px, 27%)";
const PHONE_CONTROLS_GAP = 18;
const PHONE_KEY_H = 38;
const PHONE_KEY_GAP = 16;
/** Harfler kenar boşlukları içinde kalsın (en uzun kelime 5 harf) */
const WORD_FONT = "clamp(120px, 22vw, 340px)";
const PHONE_WORD_FONT = "26vw";
const SPAWN_OFFSET_FROM_TOP = 8;

function subscribeToResize(onChange: () => void) {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
}

/** Üç tuş yan yana, ortada — iç genişliğin yaklaşık beşte biri kadar */
function readPhoneKeyW(): number {
  const inner = window.innerWidth - sideInsetPx(window.innerWidth) * 2;
  return Math.min(96, Math.floor(inner * 0.22));
}

type HeldKey = "left" | "right" | "down";

/** Siyah kutu — her turda sıradaki metin */
const ROUND_NOTES = [
  "Yes, we think that's the right kerning.",
  "Still got a problem with the kerning?",
  "Fill out the complaint form → info@artistudyo.com",
] as const;

/** Tek dokunuş — ince ayar (px) */
const STEP_SIZE = 2;
/** Harf en az 60px kayık başlar; bundan az oynatan oyuncu uğraşmamış sayılır */
const MIN_STEER_PX = 20;
/** Yana basılı tutma: kısa bekleme, sonra giderek hızlanan kayma (px/s) */
const SLIDE_DELAY = 0.16;
const SLIDE_SPEED_MIN = 60;
const SLIDE_SPEED_MAX = 420;
const SLIDE_RAMP_SECONDS = 1;
/** Aşağı ok basılıyken düşme çarpanı; geçiş yumuşak */
const SPEED_BOOST = 3;
const SPEED_EASE_TAU = 0.08;
/** Kelime çizgisi harflerin tabanına bu kadar biner — arada boşluk görünmez */
const BASELINE_OVERLAP_PX = 1;

/**
 * Harfin tipografik BASELINE'ı (viewport y). Çizgiyi buna hizalarız: düz tabanlı
 * harfler (E, R, T) tam oturur; yuvarlak/sivri harfler (O, A, S) overshoot ile
 * baseline'ı hafifçe geçer — istenen görünüm budur.
 *
 * Range.getClientRects font satır kutusunu (baseline + descent) verirdi; bu yüzden
 * çizgi descent'e kadar iniyor ve düz harflerle arada boşluk kalıyordu. Bunun yerine
 * baseline'ı sıfır yükseklikli, baseline hizalı bir DOM marker ile ölçüyoruz.
 */
function getInkBottom(el: HTMLElement): number {
  const fallback = el.getBoundingClientRect().bottom;
  if (!el.textContent) return fallback;

  const marker = document.createElement("span");
  marker.style.cssText =
    "display:inline-block;width:0;height:0;vertical-align:baseline;";
  el.appendChild(marker);
  const baseline = marker.getBoundingClientRect().top;
  el.removeChild(marker);

  return Number.isFinite(baseline) ? baseline : fallback;
}

export default function OpticalPanic({
  gameKey,
  isPlaying,
  shellReady,
  onAnswer,
  onGameStart,
  onIntroComplete,
  addRoundScore,
  onGameComplete,
  endGame,
  sequenceIndex,
  attemptIndex,
  round,
  timeLeft,
}: OpticalPanicProps) {
  const [phase, setPhase] = useState<Phase>("intro");
  const isPhone = useIsPhone();
  const phoneKeyW = useSyncExternalStore(
    subscribeToResize,
    readPhoneKeyW,
    () => 80,
  );
  const wordBottom = isPhone ? PHONE_WORD_BOTTOM : WORD_BOTTOM;
  const [currentWord, setCurrentWord] = useState<OpticalPanicRound>(() =>
    pickOpticalPanicRound(
      sequenceIndex !== undefined ? { sequenceIndex } : undefined,
    ),
  );
  const [landed, setLanded] = useState(false);
  const [flyScore, setFlyScore] = useState<{
    points: number;
    bonus: number;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const fallingRef = useRef<HTMLDivElement>(null);
  const correctCharRef = useRef<HTMLDivElement>(null);
  const fallingXRef = useRef(0);
  /** Düşüş başladığındaki yatay yer */
  const startXRef = useRef(0);
  const animRef = useRef<gsap.core.Tween | null>(null);
  const descBoxRef = useRef<HTMLDivElement>(null);
  const gameBoardRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const leftKeyRef = useRef<ArrowKeycapHandle>(null);
  const rightKeyRef = useRef<ArrowKeycapHandle>(null);
  const downKeyRef = useRef<ArrowKeycapHandle>(null);
  const noteRef = useRef<HTMLDivElement>(null);
  const wordAreaRef = useRef<HTMLDivElement>(null);
  const wordTextRef = useRef<HTMLDivElement>(null);
  const wordRowRef = useRef<HTMLDivElement>(null);
  const baselineRef = useRef<HTMLDivElement>(null);
  const fallingAreaRef = useRef<HTMLDivElement>(null);
  const fallingWordRowRef = useRef<HTMLDivElement>(null);
  const fallingWordWrapRef = useRef<HTMLDivElement>(null);
  const handleLandRef = useRef<() => void>(() => {});
  const landedRef = useRef(false);
  /** Basılı tuşlar → ne kadardır basılı (sn) */
  const heldRef = useRef(new Map<HeldKey, number>());
  /** Bu turda aşağı ok kullanıldı mı — hız bonusu yalnızca o zaman */
  const boostedRef = useRef(false);
  const timeLeftRef = useRef(timeLeft);
  const isMenuPausedRef = useRef(false);
  const menu = useSiteMenuOptional();
  const isMenuPaused = menu?.isOpen ?? false;
  const onGameStartRef = useRef(onGameStart);
  const onIntroCompleteRef = useRef(onIntroComplete);
  const endGameRef = useRef(endGame);
  useEffect(() => {
    onGameStartRef.current = onGameStart;
  });
  useEffect(() => {
    onIntroCompleteRef.current = onIntroComplete;
  });
  useEffect(() => {
    endGameRef.current = endGame;
  });
  useEffect(() => {
    isMenuPausedRef.current = isMenuPaused;
  }, [isMenuPaused]);
  useEffect(() => {
    timeLeftRef.current = timeLeft;
  }, [timeLeft]);

  const handleIntroDismiss = useCallback(() => {
    onIntroCompleteRef.current();
    setPhase("playing");
  }, []);

  const {
    cardRef: introCardRef,
    playEnabled: introPlayEnabled,
    playPressed: introPlayPressed,
    handlePlay: handleIntroPlay,
  } = useGameIntroPlay({
    active:
      phase === "intro" && !shouldSkipIntroCard(attemptIndex ?? sequenceIndex),
    onDismiss: handleIntroDismiss,
  });

  const RED_REVEAL_DELAY = 350;
  const SCORE_REVEAL_DELAY = 750;
  const NOTE_AFTER_SCORE_DELAY = 0;
  const NOTE_HOLD = 1500;

  const getFallStartY = useCallback(() => {
    const container = containerRef.current;
    const wordText = wordTextRef.current;
    const baseline = baselineRef.current;
    if (!container || !wordText) return -1200;

    const containerRect = container.getBoundingClientRect();
    const anchorRect = (baseline ?? wordText).getBoundingClientRect();
    const baselineFromTop = anchorRect.top - containerRect.top;

    return -(baselineFromTop - SPAWN_OFFSET_FROM_TOP);
  }, []);

  const syncFallingRow = useCallback(() => {
    const wordRow = wordRowRef.current;
    const fallingRow = fallingWordRowRef.current;
    const fallingArea = fallingAreaRef.current;
    if (!wordRow || !fallingRow || !fallingArea) return;

    const wordTop = wordRow.getBoundingClientRect().top;
    const areaTop = fallingArea.getBoundingClientRect().top;
    fallingRow.style.transform = `translateY(${wordTop - areaTop}px)`;
  }, []);

  const trimFontDeadSpace = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    el.style.marginBottom = "0";

    const wraps = el.querySelectorAll<HTMLElement>(".optical-panic-char-wrap");
    wraps.forEach((wrap) => {
      wrap.style.marginBottom = "0";
      const glyph = wrap.querySelector<HTMLElement>(".optical-panic-glyph");
      if (!glyph) return;

      const wrapRect = wrap.getBoundingClientRect();
      const inkBottom = getInkBottom(glyph);
      const deadSpace = wrapRect.bottom - inkBottom;
      if (deadSpace > 0.5) {
        wrap.style.marginBottom = `-${deadSpace}px`;
      }
    });
  }, []);

  const alignBaseline = useCallback(() => {
    const text = wordTextRef.current;
    const line = baselineRef.current;
    const row = wordRowRef.current;
    if (!text || !row) return;

    row.style.transform = "none";
    if (fallingWordRowRef.current) fallingWordRowRef.current.style.transform = "none";
    if (line) line.style.marginTop = "0";

    trimFontDeadSpace(text);
    trimFontDeadSpace(fallingWordWrapRef.current);

    if (line) {
      const glyphs = text.querySelectorAll<HTMLElement>(".optical-panic-glyph");
      let inkBottom = 0;
      glyphs.forEach((glyph) => {
        inkBottom = Math.max(inkBottom, getInkBottom(glyph));
      });
      const gap = line.getBoundingClientRect().top - inkBottom;
      line.style.marginTop = `${-(gap + BASELINE_OVERLAP_PX)}px`;
    }

    syncFallingRow();
  }, [syncFallingRow, trimFontDeadSpace]);

  const prepareRound = useCallback(() => {
    setCurrentWord(
      pickOpticalPanicRound(
        sequenceIndex !== undefined ? { sequenceIndex } : undefined,
      ),
    );
    fallingXRef.current =
      (Math.random() > 0.5 ? 1 : -1) * (60 + Math.floor(Math.random() * 90));
    if (correctCharRef.current) {
      gsap.set(correctCharRef.current, { opacity: 0 });
    }
    if (noteRef.current) {
      gsap.set(noteRef.current, { opacity: 0, scaleX: 0, scaleY: 0 });
    }
    if (fallingRef.current) {
      gsap.set(fallingRef.current, {
        y: getFallStartY(),
        x: fallingXRef.current,
        visibility: "hidden",
      });
    }
    if (wordTextRef.current) {
      wordTextRef.current.style.transform = "";
      wordTextRef.current.style.marginBottom = "0";
      wordTextRef.current
        .querySelectorAll<HTMLElement>(".optical-panic-char-wrap")
        .forEach((wrap) => {
          wrap.style.marginBottom = "0";
        });
    }
    if (baselineRef.current) {
      baselineRef.current.style.marginTop = "0";
    }
    if (wordRowRef.current) {
      wordRowRef.current.style.transform = "";
    }
    if (fallingWordRowRef.current) {
      fallingWordRowRef.current.style.transform = "";
    }
    if (fallingWordWrapRef.current) {
      fallingWordWrapRef.current.style.transform = "";
      fallingWordWrapRef.current.style.marginBottom = "0";
      fallingWordWrapRef.current
        .querySelectorAll<HTMLElement>(".optical-panic-char-wrap")
        .forEach((wrap) => {
          wrap.style.marginBottom = "0";
        });
    }
    setLanded(false);
    landedRef.current = false;
    setFlyScore(null);
    boostedRef.current = false;
  }, [getFallStartY, sequenceIndex]);

  useEffect(() => {
    handleLandRef.current = () => {
      if (landedRef.current) return;
      landedRef.current = true;
      setLanded(true);
      setPhase("landed");

      // Harf oturdu — süreyi durdur
      endGameRef.current?.();

      heldRef.current.clear();
      const secondsLeft = timeLeftRef.current;

      animRef.current?.kill();
      if (fallingRef.current) {
        gsap.set(fallingRef.current, { y: 0, x: fallingXRef.current });
      }

      const currentX = gsap.getProperty(fallingRef.current, "x") as number;
      const distance = Math.abs(typeof currentX === "number" ? currentX : 0);
      const steered =
        Math.abs(fallingXRef.current - startXRef.current) >= MIN_STEER_PX;
      const points = Math.round(
        scoreFromDistance(distance) * (steered ? 1 : IDLE_SCORE_RATIO),
      );
      const bonus =
        steered && boostedRef.current ? speedBonus(points, secondsLeft) : 0;

      setTimeout(() => {
        if (correctCharRef.current) {
          gsap.to(correctCharRef.current, {
            opacity: 1,
            duration: 0.35,
            ease: "power2.out",
          });
        }
      }, RED_REVEAL_DELAY);

      setTimeout(() => {
        setFlyScore({ points, bonus });
      }, RED_REVEAL_DELAY + SCORE_REVEAL_DELAY);
    };
  }, [addRoundScore, onAnswer]);

  useEffect(() => {
    if (!shellReady) return;

    const introAttempt = attemptIndex ?? sequenceIndex;

    queueMicrotask(() => {
      prepareRound();
      if (shouldSkipIntroCard(introAttempt)) {
        onIntroCompleteRef.current();
        setPhase("playing");
      } else {
        setPhase("intro");
      }
    });
  }, [shellReady, gameKey, sequenceIndex, attemptIndex, prepareRound]);

  useLayoutEffect(() => {
    if (phase !== "playing") return;
    prepareGameContentHidden({
      desc: descBoxRef.current,
      board: gameBoardRef.current,
    });
  }, [phase, gameKey]);

  useEffect(() => {
    if (phase !== "playing") return;

    const tl = runGameContentReveal(
      { desc: descBoxRef.current, board: gameBoardRef.current },
      () => onGameStartRef.current(),
    );

    return () => {
      tl.kill();
    };
  }, [phase, gameKey]);

  useEffect(() => {
    if (phase === "intro" || phase === "playing") {
      if (correctCharRef.current) {
        gsap.set(correctCharRef.current, { opacity: 0 });
      }
    }
  }, [phase, currentWord]);

  useLayoutEffect(() => {
    const run = () => {
      requestAnimationFrame(() => {
        requestAnimationFrame(alignBaseline);
      });
    };

    if (phase === "intro" || phase === "playing" || phase === "landed") {
      run();
      void document.fonts.ready.then(run);
    }

    window.addEventListener("resize", alignBaseline);
    return () => window.removeEventListener("resize", alignBaseline);
  }, [phase, currentWord, isPhone, alignBaseline]);

  // Düşen harf mount olur olmaz üst pozisyona al — y:0 flaşını önle
  useLayoutEffect(() => {
    if (phase !== "playing" || landed) return;
    const el = fallingRef.current;
    if (!el) return;

    const startY = getFallStartY();
    gsap.set(el, {
      y: startY,
      x: fallingXRef.current,
      visibility: "hidden",
    });
  }, [phase, landed, round, getFallStartY]);

  const slideBy = useCallback((dx: number) => {
    const word = wordTextRef.current;
    const gap = word?.children[currentWord.missingIndex];
    if (!fallingRef.current || !word || !(gap instanceof HTMLElement)) return;
    // Harf kelimenin iki ucundan dışarı kaçamaz
    const min = -gap.offsetLeft;
    const max = word.offsetWidth - gap.offsetLeft - gap.offsetWidth;
    fallingXRef.current = gsap.utils.clamp(min, max, fallingXRef.current + dx);
    gsap.set(fallingRef.current, { x: fallingXRef.current });
  }, [currentWord.missingIndex]);

  useEffect(() => {
    if (phase !== "playing" || !isPlaying || landed) return;

    const el = fallingRef.current;
    if (!el) return;

    let frameId = 0;

    const startFall = () => {
      const startY = getFallStartY();

      if (Math.abs(startY) < 80) {
        gsap.set(el, { visibility: "hidden" });
        frameId = requestAnimationFrame(startFall);
        return;
      }

      alignBaseline();
      gsap.set(el, { y: startY, x: fallingXRef.current, visibility: "visible" });

      slideBy(0);
      startXRef.current = fallingXRef.current;

      animRef.current = gsap.to(el, {
        y: 0,
        duration: OPTICAL_PANIC_FALL_SECONDS,
        ease: "none",
        onComplete: () => {
          const finalY = gsap.getProperty(el, "y") as number;
          if (Math.abs(finalY) > 0.5) return;
          handleLandRef.current();
        },
      });
      if (isMenuPausedRef.current) {
        animRef.current.pause();
      }
    };

    frameId = requestAnimationFrame(() => {
      frameId = requestAnimationFrame(startFall);
    });

    return () => {
      cancelAnimationFrame(frameId);
      animRef.current?.kill();
    };
  }, [phase, isPlaying, landed, round, currentWord, getFallStartY, alignBaseline, slideBy]);

  // Menü açıkken düşme animasyonunu duraklat
  useEffect(() => {
    if (phase !== "playing" || landed) return;
    const tween = animRef.current;
    if (!tween) return;

    if (isMenuPaused) {
      tween.pause();
      heldRef.current.clear();
      tween.timeScale(1);
    } else if (isPlaying) {
      tween.resume();
    }
  }, [isMenuPaused, isPlaying, phase, landed]);

  // Süre bitince harfi anında aşağı indir
  useEffect(() => {
    if (!isPlaying || phase !== "playing" || landedRef.current || timeLeft > 0) return;

    if (fallingRef.current) {
      gsap.set(fallingRef.current, { y: 0, x: fallingXRef.current });
    }
    handleLandRef.current();
  }, [isPlaying, phase, timeLeft]);

  const canControl = !landed && phase === "playing" && !isMenuPaused;

  const holdKey = useCallback(
    (key: HeldKey) => {
      if (!canControl) return;
      heldRef.current.set(key, 0);
      if (key === "left") slideBy(-STEP_SIZE);
      else if (key === "right") slideBy(STEP_SIZE);
    },
    [canControl, slideBy],
  );

  const releaseKey = useCallback((key: HeldKey) => {
    heldRef.current.delete(key);
  }, []);

  // Basılı tuşlar — aşağı: tuttukça hızlı iniş; yan: tuttukça hızlanan kayma
  useEffect(() => {
    if (!canControl || !isPlaying) return;
    const held = heldRef.current;

    const tick = (_time: number, deltaMs: number) => {
      const dt = Math.min(deltaMs / 1000, 0.05);
      const tween = animRef.current;

      if (tween) {
        const boosting = held.has("down");
        if (boosting) boostedRef.current = true;
        const target = boosting ? SPEED_BOOST : 1;
        const current = tween.timeScale();
        tween.timeScale(
          current + (target - current) * (1 - Math.exp(-dt / SPEED_EASE_TAU)),
        );
      }

      let slide = 0;
      for (const key of ["left", "right"] as const) {
        const before = held.get(key);
        if (before === undefined) continue;
        const heldFor = before + dt;
        held.set(key, heldFor);
        if (heldFor < SLIDE_DELAY) continue;
        const ramp = Math.min((heldFor - SLIDE_DELAY) / SLIDE_RAMP_SECONDS, 1);
        const speed =
          SLIDE_SPEED_MIN + (SLIDE_SPEED_MAX - SLIDE_SPEED_MIN) * ramp * ramp;
        slide += (key === "left" ? -1 : 1) * speed * dt;
      }
      if (slide !== 0) slideBy(slide);
    };

    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [canControl, isPlaying, slideBy]);

  useEffect(() => {
    const keys: Record<
      string,
      { key: HeldKey; cap: React.RefObject<ArrowKeycapHandle | null> }
    > = {
      ArrowLeft: { key: "left", cap: leftKeyRef },
      ArrowRight: { key: "right", cap: rightKeyRef },
      ArrowDown: { key: "down", cap: downKeyRef },
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const entry = keys[e.key];
      if (!entry || isMenuPaused) return;
      e.preventDefault();
      if (e.repeat) return;
      entry.cap.current?.press();
      holdKey(entry.key);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const entry = keys[e.key];
      if (!entry) return;
      e.preventDefault();
      entry.cap.current?.release();
      releaseKey(entry.key);
    };

    // Sekme değişince keyup gelmez — tuş basılı kalmasın
    const releaseAll = () => {
      for (const { key, cap } of Object.values(keys)) {
        cap.current?.release();
        releaseKey(key);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", releaseAll);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", releaseAll);
    };
  }, [holdKey, releaseKey, isMenuPaused]);

  const handleScoreLand = useCallback(
    (points: number) => {
      addRoundScore(points);
    },
    [addRoundScore],
  );

  const handleScoreFlyComplete = useCallback(
    (points: number) => {
      setFlyScore(null);

      setTimeout(() => {
        if (noteRef.current) {
          gsap.to(noteRef.current, {
            scaleX: 1,
            scaleY: 1,
            opacity: 1,
            duration: 0.5,
            ease: "back.out(1.4)",
          });
        }
      }, NOTE_AFTER_SCORE_DELAY);

      setTimeout(() => {
        onAnswer(points >= 500);
        onGameComplete?.();
      }, NOTE_AFTER_SCORE_DELAY + NOTE_HOLD);
    },
    [onAnswer, onGameComplete],
  );

  const wordChars = currentWord.word.split("");
  const charStyle = {
    fontSize: isPhone ? PHONE_WORD_FONT : WORD_FONT,
    fontFamily: "var(--font-planc), serif",
    fontWeight: 600,
    letterSpacing: "0",
    lineHeight: 1,
    display: "block",
  } as const;

  const wordTextStyle = {
    lineHeight: 0,
    margin: 0,
    padding: 0,
  } as const;

  const renderGlyph = (
    char: string,
    key: string,
    color: string,
    extra?: CSSProperties,
  ) => (
    <span key={key} className="optical-panic-char-wrap inline-block align-bottom leading-0">
      <span
        className="optical-panic-glyph block"
        style={{ ...charStyle, color, ...extra }}
      >
        {char}
      </span>
    </span>
  );

  const introActive = introPendingPhase(phase);

  const keyW = isPhone ? phoneKeyW : ARROW_KEYCAP_BODY_W;
  const keyH = isPhone ? PHONE_KEY_H : ARROW_KEYCAP_BODY_H;
  const leftKey = (
    <ArrowKeycap
      ref={leftKeyRef}
      direction="left"
      onPress={() => holdKey("left")}
      onRelease={() => releaseKey("left")}
      ariaLabel="Move left"
      keyWidth={keyW}
      keyHeight={keyH}
      edgeAlign="start"
    />
  );
  const rightKey = (
    <ArrowKeycap
      ref={rightKeyRef}
      direction="right"
      onPress={() => holdKey("right")}
      onRelease={() => releaseKey("right")}
      ariaLabel="Move right"
      keyWidth={keyW}
      keyHeight={keyH}
      edgeAlign="end"
    />
  );
  /** Aşağı ok — düşmeyi hızlandırır */
  const downKey = (
    <ArrowKeycap
      ref={downKeyRef}
      direction="down"
      onPress={() => holdKey("down")}
      onRelease={() => releaseKey("down")}
      ariaLabel="Speed up"
      keyWidth={keyW}
      keyHeight={keyH}
    />
  );
  const controls = isPhone ? (
    <div
      ref={controlsRef}
      className="flex w-full justify-center"
      style={{ gap: PHONE_KEY_GAP }}
    >
      {leftKey}
      {downKey}
      {rightKey}
    </div>
  ) : (
    <div
      ref={controlsRef}
      className="flex w-full flex-col"
      style={{ gap: ARROW_KEYCAP_GAP }}
    >
      <div className="flex w-full" style={{ gap: ARROW_KEYCAP_GAP }}>
        {leftKey}
        {rightKey}
      </div>
      <div className="flex w-full justify-center">{downKey}</div>
    </div>
  );

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 overflow-visible select-none"
      // Oklara hızlı basınca telefon sayfayı büyütmesin
      style={{ touchAction: "manipulation" }}
    >
      <GameIntroOverlay
        ref={introCardRef}
        gameId="optical-panic"
        description="Use the arrow keys to guide the falling letter into the right spot and pray your optical kerning survives the chaos."
        playEnabled={introPlayEnabled}
        playPressed={introPlayPressed}
        onPlay={handleIntroPlay}
      />

      <div
        ref={gameBoardRef}
        className="absolute inset-0"
        style={
          introActive
            ? { visibility: "hidden", pointerEvents: "none" }
            : undefined
        }
      >
      <div
        className="absolute z-10 flex flex-col"
        style={{
          left: DESC_BOX_LEFT,
          top: DESC_BOX_TOP,
          width: isPhone ? PHONE_PANEL.width : DESC_BOX_WIDTH,
          gap: isPhone ? PHONE_PANEL.gap : SHELL_SCORE_PANEL_GAP,
        }}
      >
        <GameDescBox
          ref={descBoxRef}
          gameId="optical-panic"
          style={{ position: "relative", top: "auto", left: "auto" }}
        >
          Use the arrow keys to guide the falling letter into the right spot and
          let&apos;s see how type nerd you really are.
        </GameDescBox>

        {isPhone ? null : controls}

        {/* Uyarı kutusu — ok tuşlarının hemen altında */}
        <div
          ref={noteRef}
          style={{
            opacity: 0,
            transform: "scaleX(0) scaleY(0)",
            transformOrigin: "top left",
            backgroundColor: "#1A1A1A",
            padding: "10px 12px",
            width: "100%",
            boxSizing: "border-box",
          }}
        >
          <p
            style={{
              fontFamily: "var(--font-planc), serif",
              fontWeight: 450,
              fontSize: "10px",
              lineHeight: "14px",
              color: "#FFFFFF",
            }}
          >
            {ROUND_NOTES[(attemptIndex ?? sequenceIndex ?? 0) % ROUND_NOTES.length]}
          </p>
        </div>
      </div>

      {isPhone && (
        <div
          className="absolute z-10"
          style={{
            left: SHELL_PANEL_INSET_X,
            right: SHELL_PANEL_INSET_X,
            top: `calc(100% - ${PHONE_WORD_BOTTOM} + ${PHONE_CONTROLS_GAP}px)`,
          }}
        >
          {controls}
        </div>
      )}

      {/* KELİME — sabit katman */}
      {(phase === "playing" || phase === "landed") && (
        <div
          ref={wordAreaRef}
          className="absolute left-[3%] right-[3%] z-[5] flex flex-col leading-none"
          style={{ bottom: wordBottom }}
        >
          <div className="relative flex justify-center">
            <div ref={wordRowRef} className="flex justify-center">
              <div
                ref={wordTextRef}
                className="relative inline-flex justify-center items-end leading-[0]"
                style={wordTextStyle}
              >
                {wordChars.map((char, i) =>
                  renderGlyph(
                    char,
                    `static-${i}`,
                    i === currentWord.missingIndex ? "transparent" : "#1A1A1A",
                  ),
                )}

                <div
                  ref={correctCharRef}
                  className="absolute inset-0 flex justify-center items-end pointer-events-none"
                  style={{ opacity: 0 }}
                >
                  {wordChars.map((char, i) =>
                    renderGlyph(
                      char,
                      `correct-${i}`,
                      i === currentWord.missingIndex ? "#CC2222" : "transparent",
                    ),
                  )}
                </div>
              </div>
            </div>
          </div>
          <div
            ref={baselineRef}
            className="h-[1.5px] w-full shrink-0 bg-[#1A1A1A] pointer-events-none"
          />
        </div>
      )}

      {/* DÜŞEN HARF — kelime satırıyla aynı hizada */}
      {(phase === "playing" || phase === "landed") && (
        <div
          ref={fallingAreaRef}
          className="absolute left-[3%] right-[3%] z-[25] pointer-events-none flex flex-col leading-none"
          style={{ bottom: wordBottom }}
        >
          <div ref={fallingWordRowRef} className="flex justify-center">
            <div
              ref={fallingWordWrapRef}
              className="relative inline-flex justify-center items-end leading-[0]"
              style={wordTextStyle}
            >
              {wordChars.map((char, i) =>
                renderGlyph(char, `ghost-${i}`, "#1A1A1A", {
                  visibility: "hidden",
                }),
              )}
              <div
                ref={fallingRef}
                className="absolute inset-0 flex justify-center items-end pointer-events-none"
                style={{ visibility: "hidden" }}
              >
                {wordChars.map((char, i) =>
                  renderGlyph(
                    char,
                    `falling-${i}`,
                    i === currentWord.missingIndex ? "#1A1A1A" : "transparent",
                  ),
                )}
              </div>
            </div>
          </div>
          <div aria-hidden className="h-[1.5px] w-full shrink-0" />
        </div>
      )}
      </div>

      {flyScore !== null && (
        <ScoreFlyPopup
          points={flyScore.points}
          bonus={{ label: "SPEED BONUS", points: flyScore.bonus }}
          onScoreLand={() => handleScoreLand(flyScore.points)}
          onBonusLand={() => handleScoreLand(flyScore.bonus)}
          onComplete={() => handleScoreFlyComplete(flyScore.points)}
        />
      )}

    </div>
  );
}
