"use client";

import gsap from "gsap";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import XmasSnow from "@/components/intro/XmasSnow";
import { StudyoCredit } from "@/components/StudyoCredit";
import PressButton from "@/components/PressButton";
import {
  MENU_BAR_INK_VAR,
  MENU_BLUR_BG_VAR,
} from "@/components/site-menu/constants";
import {
  CARD_DROP,
  CARD_OFFSET_X,
  CARD_OFFSET_Y,
  getButtonsBottom,
  getDesignScale,
  getPlayerCardTop,
  getRingFit,
  INTRO_BADGE_GROW,
  INTRO_BADGE_HOLD,
  INTRO_BADGE_START,
  INTRO_BLUR_DURATION,
  INTRO_CARD_IN_DURATION,
  INTRO_CARD_IN_START,
  INTRO_HUD_EXIT_DURATION,
  INTRO_HUD_EXIT_START,
  INTRO_Y,
  PLAYER_CARD_H,
  PLAYER_CARD_W,
  RESULTS_STACK_LIFT,
  RING_DISPLAY_PX,
  SCOREBOARD_CARD_GAP,
  BUTTONS_BOTTOM,
} from "@/components/marathon-results/constants";
import {
  elevateHudPanel,
  hideHudPanelElements,
  restoreHudPanelElements,
} from "@/components/marathon-results/hudPanelIntro";
import { PlayerScoreCard } from "@/components/marathon-results/PlayerScoreCard";
import {
  BOARD_ROW_H,
  ScoreboardTable,
} from "@/components/marathon-results/ScoreboardTable";
import { getScoreRingImage } from "@/lib/scoreRing";
import {
  findScoreboardSlot,
  toScoreboardEntry,
  type ScoreboardEntry,
} from "@/lib/scoreboard";
import { useGameStore } from "@/stores/gameStore";

/** Oyuncu satırının tırmanışı — her sırada kısa bir kapışma */
const CLIMB_STEP_DURATION = 0.34;
const CLIMB_STEP_PAUSE = 0.1;
/** Halka küçülürken zemin siyaha döner, kar başlar */
const NIGHT_FADE_DURATION = 1.6;

interface MarathonResultsProps {
  score: number;
  /** Oyuncudan önceki ilk 10; yüklenene kadar ya da bağlantı yoksa null */
  board: readonly ScoreboardEntry[] | null;
  onPlayAgain: () => void;
  instant?: boolean;
  freezeScene?: number | null;
}

export function MarathonResults({
  score,
  board,
  onPlayAgain,
  instant = false,
  freezeScene = null,
}: MarathonResultsProps) {
  const router = useRouter();
  const nickname = useGameStore((s) => s.nickname);

  const ringSrc = useMemo(() => getScoreRingImage(score), [score]);
  const avatarFaceSrc = useGameStore((s) => s.avatarFaceSrc);
  const player = toScoreboardEntry(nickname, score, avatarFaceSrc);
  const playerHex = player.hex;
  const playerSlot = board ? findScoreboardSlot(board, score) : null;
  /** Tablo her yerine oturduğunda artar — tırmanış o zaman başlar */
  const [climbRun, setClimbRun] = useState(0);

  const [designScale, setDesignScale] = useState(1);
  const [buttonsBottom, setButtonsBottom] = useState(BUTTONS_BOTTOM);
  /** Siyah zemin + kar (tablo bölümü) */
  const [night, setNight] = useState(false);

  /* ── Refs ── */
  const blurRef = useRef<HTMLDivElement>(null);
  const nightRef = useRef<HTMLDivElement>(null);
  const scaleWrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const boardClipRef = useRef<HTMLDivElement>(null);
  const boardInnerRef = useRef<HTMLDivElement>(null);
  const boardEdgeRef = useRef<HTMLDivElement>(null);
  const badgeWrapRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const cardRootRef = useRef<HTMLDivElement>(null);
  const avatarCellRef = useRef<HTMLDivElement>(null);
  const hexCellRef = useRef<HTMLDivElement>(null);
  const labelCellRef = useRef<HTMLDivElement>(null);
  const scoreCellRef = useRef<HTMLDivElement>(null);
  const homeBtnRef = useRef<HTMLDivElement>(null);
  const againBtnRef = useRef<HTMLDivElement>(null);
  const ringSpinRef = useRef<gsap.core.Tween | null>(null);

  /* ── Responsive scale ── */
  useLayoutEffect(() => {
    const updateScale = () => {
      const scale = getDesignScale(window.innerWidth, window.innerHeight);
      setDesignScale(scale);
      setButtonsBottom(getButtonsBottom(window.innerHeight, scale));
    };
    updateScale();
    window.addEventListener("resize", updateScale);
    return () => window.removeEventListener("resize", updateScale);
  }, []);

  /* ── Siyah zeminde menü simgesi açık renk, menü zemini daha örtücü ── */
  useEffect(() => {
    if (!night) return;
    const root = document.documentElement;
    root.style.setProperty(MENU_BAR_INK_VAR, "#E5E5E5");
    root.style.setProperty(MENU_BLUR_BG_VAR, "rgba(229, 229, 229, 0.92)");
    return () => {
      root.style.removeProperty(MENU_BAR_INK_VAR);
      root.style.removeProperty(MENU_BLUR_BG_VAR);
    };
  }, [night]);

  /* ── Main animation timeline ── */
  useLayoutEffect(() => {
    const blur = blurRef.current;
    const nightLayer = nightRef.current;
    const scaleWrap = scaleWrapRef.current;
    const stage = stageRef.current;
    const boardClip = boardClipRef.current;
    const boardInner = boardInnerRef.current;
    const boardEdge = boardEdgeRef.current;
    const badge = badgeWrapRef.current;
    const card = cardRef.current;
    const cardRoot = cardRootRef.current;
    const avatarCell = avatarCellRef.current;
    const hexCell = hexCellRef.current;
    const labelCell = labelCellRef.current;
    const scoreCell = scoreCellRef.current;
    const homeBtn = homeBtnRef.current;
    const againBtn = againBtnRef.current;

    if (
      !blur ||
      !nightLayer ||
      !scaleWrap ||
      !stage ||
      !boardClip ||
      !boardInner ||
      !boardEdge ||
      !badge ||
      !card ||
      !cardRoot ||
      !avatarCell ||
      !hexCell ||
      !labelCell ||
      !scoreCell ||
      !homeBtn ||
      !againBtn
    )
      return;

    /** Halka görselini sürekli yavaş döndür — ease yok, duraksama yok. */
    const startRingSpin = (fromAngle = 0) => {
      ringSpinRef.current?.kill();
      gsap.set(badge, { rotation: fromAngle });
      ringSpinRef.current = gsap.to(badge, {
        rotation: fromAngle + 360,
        duration: 38,
        repeat: -1,
        ease: "none",
      });
    };

    const stopRingSpin = () => {
      ringSpinRef.current?.kill();
      ringSpinRef.current = null;
    };

    const boardFullH = boardInner.offsetHeight;
    gsap.set(
      boardInner.querySelectorAll("[data-board-row], [data-board-player]"),
      { y: 0 },
    );
    gsap.set(boardEdge, { autoAlpha: 1 });

    const hudPanel = elevateHudPanel();
    const hudTargets = hudPanel ? [hudPanel.hex, hudPanel.score] : [];

    const syncHudElevated = () => {
      elevateHudPanel();
    };

    const setIntroHidden = () => {
      gsap.set(card, { scale: 0, opacity: 0, transformOrigin: "50% 50%" });
      gsap.set(cardRoot, { opacity: 1 });
      gsap.set(avatarCell, { opacity: 1 });
      gsap.set(hexCell, { opacity: 1 });
      gsap.set(labelCell, { opacity: 1 });
      gsap.set(scoreCell, { opacity: 1 });
    };

    const ringFit = getRingFit(window.innerWidth, designScale);

    const setCardAssembled = (scale = ringFit) => {
      gsap.set(card, { scale, opacity: 1, transformOrigin: "50% 50%" });
      gsap.set(cardRoot, { opacity: 1 });
      gsap.set(avatarCell, { opacity: 1 });
      gsap.set(hexCell, { opacity: 1 });
      gsap.set(labelCell, { opacity: 1 });
      gsap.set(scoreCell, { opacity: 1 });
      hideHudPanelElements();
    };

    const computeFinalY = () => {
      const scale = designScale;
      const vh = window.innerHeight;
      const targetCardTop = getPlayerCardTop(vh, scale);
      const cardRect = card.getBoundingClientRect();
      const stageY = Number(gsap.getProperty(stage, "y")) || 0;
      const delta = targetCardTop - cardRect.top;

      return stageY + delta / scale;
    };

    /* ── Freeze scenes ── */
    const applyScene2570 = () => {
      gsap.set(blur, { opacity: 1 });
      gsap.set(stage, { y: INTRO_Y });
      gsap.set(boardClip, { height: 0 });
      gsap.set(badge, { opacity: 0, scale: 0 });
      setIntroHidden();
      syncHudElevated();
      gsap.set(homeBtn, { y: 52, opacity: 0 });
      gsap.set(againBtn, { y: 52, opacity: 0 });
    };

    const applyScene1679 = () => {
      gsap.set(blur, { opacity: 1 });
      gsap.set(stage, { y: INTRO_Y });
      gsap.set(boardClip, { height: 0 });
      hideHudPanelElements();
      setCardAssembled();
      gsap.set(badge, {
        scale: 0.38,
        opacity: 0.85,
        rotation: -73,
        transformOrigin: "50% 50%",
      });
      gsap.set(homeBtn, { y: 52, opacity: 0 });
      gsap.set(againBtn, { y: 52, opacity: 0 });
    };

    const applyScene2405 = () => {
      gsap.set(blur, { opacity: 1 });
      gsap.set(stage, { y: INTRO_Y });
      gsap.set(boardClip, { height: 0 });
      gsap.set(badge, { scale: 1, opacity: 1, rotation: 0 });
      setCardAssembled();
      hideHudPanelElements();
      gsap.set(homeBtn, { y: 52, opacity: 0 });
      gsap.set(againBtn, { y: 52, opacity: 0 });
      startRingSpin(0);
    };

    const applyScene2223 = () => {
      gsap.set(blur, { opacity: 1 });
      gsap.set(stage, { y: INTRO_Y });
      gsap.set(boardClip, { height: 0 });
      gsap.set(badge, { scale: 1, opacity: 1, rotation: 63.15 });
      setCardAssembled();
      hideHudPanelElements();
      gsap.set(homeBtn, { y: 52, opacity: 0 });
      gsap.set(againBtn, { y: 52, opacity: 0 });
      startRingSpin(63.15);
    };

    const applyFinal = (stageY: number) => {
      stopRingSpin();
      gsap.set(blur, { opacity: 1 });
      hideHudPanelElements();
      gsap.set(stage, { y: stageY });
      gsap.set(boardClip, { height: boardFullH, overflow: "visible" });
      gsap.set(boardEdge, { autoAlpha: 0 });
      gsap.set(badge, { opacity: 0, scale: 0 });
      setCardAssembled(1);
      gsap.set(nightLayer, { opacity: 1 });
      queueMicrotask(() => {
        setNight(true);
        setClimbRun((run) => run + 1);
      });
      gsap.set(homeBtn, { y: 0, opacity: 1 });
      gsap.set(againBtn, { y: 0, opacity: 1 });
      restoreHudPanelElements();
    };

    if (freezeScene === 2570) {
      applyScene2570();
      return;
    }
    if (freezeScene === 1679) {
      applyScene1679();
      return;
    }
    if (freezeScene === 2405) {
      applyScene2405();
      return;
    }
    if (freezeScene === 2223) {
      applyScene2223();
      return;
    }
    if (instant) {
      applyFinal(computeFinalY());
      return;
    }

    /* ── Full animation ── */
    gsap.set(blur, { opacity: 0 });
    gsap.set(nightLayer, { opacity: 0 });
    gsap.set(stage, { y: INTRO_Y });
    gsap.set(boardClip, { height: 0 });
    setIntroHidden();
    syncHudElevated();
    gsap.set(badge, {
      scale: 0,
      opacity: 0,
      rotation: -73,
      transformOrigin: "50% 50%",
    });
    gsap.set(homeBtn, { y: 52, opacity: 0 });
    gsap.set(againBtn, { y: 52, opacity: 0 });

    const tl = gsap.timeline({ defaults: { ease: "power2.out" } });

    const badgeSpinStart = INTRO_BADGE_START;
    const badgeGrowDuration = INTRO_BADGE_GROW;
    const badgeShrinkStart = badgeSpinStart + badgeGrowDuration + INTRO_BADGE_HOLD;
    const stageDropStart = badgeShrinkStart + 0.75;
    const stageDropDuration = 1.8;
    const boardRevealStart = stageDropStart + 1.1;
    const boardRevealDuration = 2.0;
    // Kart inişi bitsin — aynı anda iki stage.y tween titreme yapıyor
    const stageFinalStart = stageDropStart + stageDropDuration + 0.05;
    const stageFinalDuration = 1.6;
    const buttonsStart = stageFinalStart + stageFinalDuration + 0.35;
    let finalStageY = INTRO_Y + CARD_DROP;

    // 1) Blur — gerçek sağ panel (HEX + skor) net kalır
    tl.to(blur, { opacity: 1, duration: INTRO_BLUR_DURATION }, 0);
    tl.add(() => syncHudElevated(), 0);

    // 2) Sağ panel yavaş bounce ile kaybolur
    if (hudTargets.length > 0) {
      tl.to(
        hudTargets,
        {
          scale: 0.5,
          opacity: 0,
          y: -20,
          duration: INTRO_HUD_EXIT_DURATION,
          ease: "back.in(1.8)",
          stagger: 0.1,
          onComplete: hideHudPanelElements,
        },
        INTRO_HUD_EXIT_START,
      );
    }

    // 3) Skor kartı ortada yavaş bouncy belirir
    tl.to(
      card,
      {
        scale: ringFit,
        opacity: 1,
        duration: INTRO_CARD_IN_DURATION,
        ease: "back.out(1.6)",
      },
      INTRO_CARD_IN_START,
    );

    // 4) Halka belirir — scale/opacity; dönüş ayrı sürekli tween
    tl.fromTo(
      badge,
      { scale: 0, opacity: 0 },
      {
        scale: 1,
        opacity: 1,
        duration: badgeGrowDuration,
        ease: "power2.out",
        transformOrigin: "50% 50%",
      },
      badgeSpinStart,
    );
    tl.add(
      () => {
        const rot = Number(gsap.getProperty(badge, "rotation")) || -73;
        startRingSpin(rot);
      },
      badgeSpinStart,
    );

    // Halka merkeze doğru küçülürken dönüş devam eder
    tl.to(
      badge,
      {
        scale: 0,
        opacity: 0,
        duration: 1.15,
        ease: "sine.inOut",
        force3D: true,
        transformOrigin: "50% 50%",
        onComplete: () => stopRingSpin(),
      },
      badgeShrinkStart,
    );

    tl.to(
      card,
      { scale: 1, duration: 1.15, ease: "sine.inOut" },
      badgeShrinkStart,
    );

    // Zemin siyaha döner, kar yağmaya başlar
    tl.call(() => setNight(true), [], badgeShrinkStart);
    tl.to(
      nightLayer,
      { opacity: 1, duration: NIGHT_FADE_DURATION, ease: "sine.inOut" },
      badgeShrinkStart,
    );

    // Kart aşağı, skorboard yukarı açılır
    tl.to(
      stage,
      { y: INTRO_Y + CARD_DROP, duration: stageDropDuration, ease: "power2.inOut" },
      stageDropStart,
    );
    tl.to(
      boardClip,
      {
        height: boardFullH,
        duration: boardRevealDuration,
        ease: "power3.out",
        roundProps: "height",
        onComplete: () => {
          boardClip.style.overflow = "visible";
          gsap.set(boardEdge, { autoAlpha: 0 });
        },
      },
      boardRevealStart,
    );
    tl.call(
      () => {
        finalStageY = computeFinalY();
      },
      [],
      stageFinalStart,
    );
    tl.to(
      stage,
      {
        y: function () {
          return finalStageY;
        },
        duration: stageFinalDuration,
        ease: "power2.inOut",
      },
      stageFinalStart,
    );

    // İlk 10 — tablo yerine oturunca oyuncu sırasına tırmanır
    tl.call(
      () => setClimbRun((run) => run + 1),
      [],
      stageFinalStart + stageFinalDuration + 0.15,
    );

    // Buttons
    tl.to(
      homeBtn,
      { y: 0, opacity: 1, duration: 1.0, ease: "back.out(1.35)" },
      buttonsStart,
    );
    tl.to(
      againBtn,
      { y: 0, opacity: 1, duration: 1.0, ease: "back.out(1.35)" },
      buttonsStart + 0.25,
    );

    return () => {
      tl.kill();
      stopRingSpin();
      restoreHudPanelElements();
    };
  }, [designScale, freezeScene, instant]);

  /* ── Sıralama panelindeki gibi: oyuncu alttan girer, geçtiği satır bir aşağı iner ── */
  useLayoutEffect(() => {
    const boardInner = boardInnerRef.current;
    if (!boardInner || climbRun === 0) return;
    const rows = gsap.utils.toArray<HTMLElement>(
      boardInner.querySelectorAll("[data-board-row]"),
    );
    const playerRow = boardInner.querySelector<HTMLElement>("[data-board-player]");
    gsap.set(rows, { y: 0 });
    if (!playerRow || playerSlot === null) return;

    gsap.set(playerRow, { y: 0 });
    const climb = gsap.timeline();
    for (let slot = rows.length - 1; slot >= playerSlot; slot--) {
      const step = rows.length - 1 - slot;
      const at = step * (CLIMB_STEP_DURATION + CLIMB_STEP_PAUSE);
      const move = { duration: CLIMB_STEP_DURATION, ease: "power2.inOut" };
      climb.to(playerRow, { y: -(step + 1) * BOARD_ROW_H, ...move }, at);
      climb.to(rows[slot]!, { y: BOARD_ROW_H, ...move }, at);
    }
    if (instant) climb.progress(1);
    return () => {
      climb.kill();
    };
  }, [climbRun, playerSlot, instant]);

  /* ─── RENDER ─── */
  return (
    <div
      className="pointer-events-auto fixed inset-0 z-[60] overflow-hidden"
      aria-live="polite"
    >
      {/* Blur backdrop */}
      <div
        ref={blurRef}
        className="fixed inset-0"
        style={{
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
          backgroundColor: "rgba(229, 229, 229, 0.68)",
        }}
      />

      {/* Siyah zemin + girişteki kar — tablonun arkasında */}
      <div ref={nightRef} aria-hidden className="fixed inset-0 bg-black opacity-0">
        {night && <XmasSnow />}
      </div>

      {/* Center stage */}
      <div className="relative flex h-full w-full items-center justify-center">
        <div
          ref={scaleWrapRef}
          style={{
            transform: `scale(${designScale})`,
            transformOrigin: "center center",
            marginTop: -RESULTS_STACK_LIFT,
          }}
        >
          <div
            ref={stageRef}
            className="relative overflow-visible"
            style={{ width: PLAYER_CARD_W, minHeight: PLAYER_CARD_H }}
          >
            {/* Scoreboard (above card, clipped) */}
            <div
              ref={boardClipRef}
              className="absolute left-0 w-full overflow-hidden"
              style={{
                height: 0,
                bottom: `calc(100% + ${SCOREBOARD_CARD_GAP}px)`,
              }}
            >
              <div ref={boardInnerRef}>
                <ScoreboardTable
                  entries={board ?? []}
                  player={playerSlot === null ? null : player}
                />
              </div>
              {/* Tablo açılırken alt kenar — maske tablonun kendi çizgisini gizler */}
              <div
                ref={boardEdgeRef}
                aria-hidden
                className="absolute bottom-0 left-0 h-px w-full bg-[#1A1A1A]"
              />
            </div>

            {/* Card + Badge */}
            <div ref={cardRef} className="relative">
              {/* Badge (centered on card) */}
              <div
                ref={badgeWrapRef}
                className="pointer-events-none absolute z-[0]"
                style={{
                  width: RING_DISPLAY_PX,
                  height: RING_DISPLAY_PX,
                  left: -CARD_OFFSET_X,
                  top: -CARD_OFFSET_Y,
                  transformOrigin: "50% 50%",
                  backfaceVisibility: "hidden",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={ringSrc}
                  alt=""
                  className="h-full w-full object-contain"
                  draggable={false}
                />
              </div>

              {/* Score card */}
              <div className="relative z-[2]">
                <PlayerScoreCard
                  hex={playerHex}
                  score={score}
                  refs={{
                    root: cardRootRef,
                    avatar: avatarCellRef,
                    hex: hexCellRef,
                    label: labelCellRef,
                    score: scoreCellRef,
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Buttons — Figma alt boşluk; skor kartının altında kalır */}
      <div
        className="fixed left-1/2 z-[3] flex -translate-x-1/2 items-center gap-6"
        style={{ bottom: buttonsBottom }}
      >
        <div ref={homeBtnRef}>
          <PressButton
            label="HOME"
            width={120}
            height={60}
            onClick={() => router.push("/")}
          />
        </div>
        <div ref={againBtnRef}>
          <PressButton
            label="AGAIN!"
            width={120}
            height={60}
            onClick={onPlayAgain}
          />
        </div>
      </div>

      {night && (
        <StudyoCredit
          desktop="hidden"
          light
          className="credit-fade-in site-chrome-credit"
        />
      )}
    </div>
  );
}
