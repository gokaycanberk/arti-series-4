"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import {
  getLabelImpact,
  pickScoreLabel,
  rememberScoreLabel,
  SCORE_STACK_COLORS,
  SCORE_STACK_LAYERS,
  SCORE_STACK_STEP,
} from "./scoreUtils";
import {
  SCORE_FLIGHTS,
  SCORE_FLIGHT_STEPS,
  SCORE_FLIGHT_SNAPSHOT,
  resolveScorePlacement,
  sampleFlight,
  type ScorePlacement,
} from "./scoreFlight";

interface Point {
  x: number;
  y: number;
}

interface ScoreSideRevealProps {
  points: number;
  /** Figma: çoğu oyunda ortada, Bezier Brain'de harfin sağında */
  placement?: ScorePlacement;
  /** Sayılar skora ulaşırken — sahnedeki şekil artık çıkabilir */
  onSceneExit?: () => void;
  /** Öndeki sayı skor kutusuna vardı */
  onScoreLand?: () => void;
  onComplete?: () => void;
  targetId?: string;
  label?: string | null;
  /** Etiketin üstüne ikinci kutu çarpar, sayı bu kadar yukarı sayar */
  bonus?: { label: string; points: number } | null;
  onBonusLand?: () => void;
}

/** Figma 1920 genişlikte 200px rakam; diğer tüm ölçüler buna oranlı */
const FIGMA_FONT_PX = 200;
/** Rakam boyuna oranla karakter genişliği (üst sınır) */
const CHAR_WIDTH_EM = 0.6;
const EDGE_GAP = 16;
/** Figma: 200px rakama 80px etiket */
const LABEL_RATIO = 0.4;
/** Bonus kutusu etiketten biraz küçük */
const BONUS_RATIO = 0.27;
/** Büyük rakamın yarı yüksekliği (font boyuna oranla) */
const GLYPH_HALF_EM = 0.38;

/** Figma oranı; dar ekranda uzun puan (+1000) kenardan taşmayacak kadar küçülür */
function scoreFontSize(charCount: number, ratio = 1) {
  const fit = `calc((100vw - ${EDGE_GAP * 2}px) / ${(charCount * CHAR_WIDTH_EM).toFixed(2)})`;
  return `calc(min(clamp(140px, 10.42vw, 200px), ${fit}) * ${ratio})`;
}

const LABEL_PAD = 10;
const LAYER_STAGGER = 0.055;
const LAYER_REVEAL = 0.36;
/** Belirme boyunca yığının toplam yukarı süzülmesi — son katmanla birlikte biter */
const DRIFT_UP_PX = 10;
const PRE_FLY_HOLD = 0.7;

/** Uçuşta bir Figma karesi aralığının süresi; katmanlar da bu arayla kalkar */
const FLY_STEP = 0.077;
/** Etiket, öndeki iki sayının hemen ardından kalkar */
const TAG_DELAY_STEPS = 2;
/** Sayıların dönüşünün bu kadarına uyar — yazı okunur kalsın */
const TAG_TURN = 0.4;
/** Yolun bu durakları arasında söner */
const TAG_FADE_START = 5;
const TAG_FADE_END = 9;
/** Son sayıdan sonra haneler dururken kısa bekleme */
const LAND_HOLD = 0.75;
const LABEL_ROTATION = -20;

/** Etiket ve bonus kutusu sayıların renklerinden — ikisi hep farklı */
function pickTagColors(): [string, string] {
  const [label, bonus] = gsap.utils.shuffle([...SCORE_STACK_COLORS]);
  return [label!, bonus!];
}
/** Etiket okunduktan sonra bonus kutusunun gelişi */
const BONUS_DELAY = 0.45;
const BONUS_COUNT_DURATION = 0.7;
/** Bonus kutusu etiketin alt kenarına biner (200px rakama göre px) */
const BONUS_OFFSET_Y = 96;

function readScoreTarget(targetId: string): Point | null {
  const el = document.getElementById(targetId);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 };
}

/**
 * Yazıyı kutusunda görünen mürekkebine göre ortalar: fontun satır payı ve
 * harflerin yan boşlukları simetrik değil, kendi hâlinde yazı kayık durur.
 */
function centerInk(box: HTMLElement | null, retry = true) {
  const text = box?.firstElementChild;
  const pen = document.createElement("canvas").getContext("2d");
  if (!box || !(text instanceof HTMLElement) || !pen) return;
  const { fontWeight, fontFamily } = getComputedStyle(box);
  // 100px'te ölç, em olarak yaz — ekran boyu değişince de doğru kalır
  const font = `${fontWeight} 100px ${fontFamily}`;
  if (retry && !document.fonts.check(font)) {
    // İlk puanda font henüz inmemiş olabilir; etiket görünmeden yetişir
    void document.fonts.load(font).then(() => centerInk(box, false));
    return;
  }
  pen.font = font;
  const ink = pen.measureText(text.textContent ?? "");
  const capHeight = pen.measureText("H").actualBoundingBoxAscent;
  const dx =
    (ink.width - ink.actualBoundingBoxRight + ink.actualBoundingBoxLeft) / 2;
  const dy =
    (capHeight - ink.fontBoundingBoxAscent + ink.fontBoundingBoxDescent) / 2;
  text.style.transform = `translate(${dx / 100}em, ${dy / 100}em)`;
}

function setCenter(el: HTMLElement, x: number, y: number) {
  gsap.set(el, { x, y, xPercent: -50, yPercent: -50 });
}

/**
 * Figma: 20-1737 ilk renk → 20-1831 yukarı yığılma → 13-1553 etiket →
 * 20-1918 / 23-5136 skora uçuş → 20-2114 sahne boşalır
 */
export default function ScoreSideReveal({
  points,
  placement = "center",
  onSceneExit,
  onScoreLand,
  onComplete,
  targetId = "gs-score-digits",
  label: labelOverride,
  bonus = null,
  onBonusLand,
}: ScoreSideRevealProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const layerRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const labelRef = useRef<HTMLDivElement>(null);
  const bonusRef = useRef<HTMLDivElement>(null);
  const onSceneExitRef = useRef(onSceneExit);
  const onScoreLandRef = useRef(onScoreLand);
  const onCompleteRef = useRef(onComplete);
  const onBonusLandRef = useRef(onBonusLand);
  // Bir kez seçilir; animasyon sürerken kelime değişmez
  const [picked] = useState(() => pickScoreLabel(points));
  const [[labelColor, bonusColor]] = useState(pickTagColors);
  const label = labelOverride ?? picked?.text ?? null;
  const labelTier = picked?.tier ?? "ok";
  useEffect(() => {
    if (picked) rememberScoreLabel(picked);
  }, [picked]);
  const text = `+${points}`;
  const bonusLabel = bonus && bonus.points > 0 ? bonus.label : null;
  const bonusPoints = bonusLabel ? bonus!.points : 0;
  /** Sayı bonusla büyüyünce de sığsın diye boy son hâline göre seçilir */
  const charCount = `+${points + bonusPoints}`.length;

  useEffect(() => {
    onSceneExitRef.current = onSceneExit;
    onScoreLandRef.current = onScoreLand;
    onCompleteRef.current = onComplete;
    onBonusLandRef.current = onBonusLand;
  }, [onSceneExit, onScoreLand, onComplete, onBonusLand]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const labelEl = labelRef.current;
    const bonusEl = bonusRef.current;
    const firstLayer = layerRefs.current[0];
    if (!root || !firstLayer) return;

    centerInk(labelEl);
    centerInk(bonusEl);

    const flight = SCORE_FLIGHTS[resolveScorePlacement(placement)];
    const unit = parseFloat(getComputedStyle(firstLayer).fontSize) / FIGMA_FONT_PX;
    const halfWidth = firstLayer.offsetWidth / 2;

    // Oyun alanı transform'luysa "fixed" ona göre konumlanır; farkı geri al
    const frame = root.getBoundingClientRect();

    /** Yığının oturduğu nokta (en alttaki katmanın merkezi) — ekrandan taşmaz */
    const base = {
      x:
        Math.min(
          window.innerWidth * flight.originX,
          Math.max(window.innerWidth - halfWidth - EDGE_GAP, window.innerWidth / 2),
        ) - frame.left,
      y: window.innerHeight * flight.originY - frame.top,
    };
    // Dar/kısa ekranda skor panelinin altına in — sayılar kutuların üstüne binmesin
    const panel = document
      .getElementById("gs-right-panel")
      ?.getBoundingClientRect();
    if (panel && base.x + frame.left + halfWidth > panel.left) {
      const glyphHalf = GLYPH_HALF_EM * FIGMA_FONT_PX * unit;
      const stackHeight = (SCORE_STACK_LAYERS - 1) * SCORE_STACK_STEP * unit;
      const minY = panel.bottom + EDGE_GAP + glyphHalf + stackHeight;
      const maxY = window.innerHeight - EDGE_GAP - glyphHalf;
      base.y = Math.max(base.y, Math.min(minY, maxY) - frame.top);
    }

    /** Katman i: 0 = alt (ilk renk), 7 = üst */
    const layerOffset = (i: number) => -i * SCORE_STACK_STEP * unit;

    const ctx = gsap.context(() => {
      const stack = { y: base.y + DRIFT_UP_PX * unit };

      layerRefs.current.forEach((layer, i) => {
        if (!layer) return;
        setCenter(layer, base.x, stack.y);
        gsap.set(layer, {
          opacity: 0,
          scale: 1,
          rotation: 0,
          color: SCORE_STACK_COLORS[i],
          transformOrigin: "50% 50%",
        });
      });

      const labelImpact = label ? getLabelImpact(labelTier) : null;

      if (labelEl) {
        setCenter(
          labelEl,
          base.x + flight.label.x * unit,
          base.y + flight.label.y * unit,
        );
        gsap.set(labelEl, {
          opacity: 0,
          scale: labelImpact?.startScale ?? 0,
          rotation: labelImpact?.startRotation ?? LABEL_ROTATION,
          transformOrigin: "50% 50%",
        });
      }

      if (bonusEl) {
        // Rastgele yapıştırılmış gibi: etikete ters yönde, hafif kayık
        setCenter(
          bonusEl,
          base.x + (flight.label.x + gsap.utils.random(-14, 26)) * unit,
          base.y + (flight.label.y + BONUS_OFFSET_Y) * unit,
        );
        gsap.set(bonusEl, {
          opacity: 0,
          scale: 3.4,
          rotation: gsap.utils.random(2, 9) + 12,
          transformOrigin: "50% 50%",
        });
      }

      const revealDuration =
        LAYER_REVEAL + (SCORE_STACK_LAYERS - 1) * LAYER_STAGGER;

      // Microtask: sahnenin çıkış animasyonu bu gsap context'ine yazılmasın,
      // yoksa sayılar kalkınca ctx.revert() onu da yarıda keser
      const startSceneExit = () =>
        queueMicrotask(() => onSceneExitRef.current?.());

      const tl = gsap.timeline({
        onComplete: () => onCompleteRef.current?.(),
      });

      /** Katmanların yerine oturma oranı (0–1) */
      const rise: Record<number, number> = {};
      layerRefs.current.forEach((_, i) => {
        rise[i] = 0;
      });

      // İlk renk belirir, diğerleri ondan yukarı kayarak yığılır
      layerRefs.current.forEach((layer, i) => {
        if (!layer) return;
        const at = i * LAYER_STAGGER;

        if (i === 0) {
          tl.to(
            layer,
            { opacity: 1, duration: LAYER_REVEAL, ease: "power2.out" },
            at,
          );
        } else {
          tl.set(layer, { opacity: 1 }, at);
          tl.to(
            rise,
            { [i]: 1, duration: LAYER_REVEAL, ease: "power2.out" },
            at,
          );
        }
      });

      // Hafif yukarı süzülme — belirmeyle aynı anda, sonda ayrı bir zıplama yok
      tl.to(
        stack,
        {
          y: base.y,
          duration: revealDuration,
          ease: "sine.out",
          onUpdate: () => {
            layerRefs.current.forEach((layer, i) => {
              if (!layer) return;
              setCenter(layer, base.x, stack.y + layerOffset(i) * (rise[i] ?? 0));
            });
          },
        },
        0,
      );

      const labelAt = revealDuration + 0.38;

      if (label && labelEl && labelImpact) {
        tl.to(
          labelEl,
          {
            opacity: 1,
            scale: labelImpact.overshoot,
            rotation: LABEL_ROTATION,
            duration: labelImpact.slam,
            ease: "power4.in",
          },
          labelAt,
        );

        tl.to(
          labelEl,
          {
            scale: 1,
            duration: labelImpact.settle,
            ease: "power2.out",
          },
          labelAt + labelImpact.slam,
        );

      } else {
        // Etiketsiz puan da aynı süre okunur
        tl.to({}, { duration: 0.01 }, labelAt);
      }

      if (bonusEl) {
        const impact = getLabelImpact("good");
        const bonusAt = tl.duration() + BONUS_DELAY;
        const count = { value: points };

        tl.to(
          bonusEl,
          {
            opacity: 1,
            scale: impact.overshoot,
            rotation: gsap.utils.random(2, 9),
            duration: impact.slam,
            ease: "power4.in",
          },
          bonusAt,
        );
        tl.to(
          bonusEl,
          { scale: 1, duration: impact.settle, ease: "power2.out" },
          bonusAt + impact.slam,
        );
        // Alttaki puan sayaç gibi yükselir
        tl.to(
          count,
          {
            value: points + bonusPoints,
            duration: BONUS_COUNT_DURATION,
            ease: "power1.out",
            onUpdate: () => {
              const shown = `+${Math.round(count.value)}`;
              layerRefs.current.forEach((layer) => {
                if (layer) layer.textContent = shown;
              });
            },
          },
          bonusAt + impact.slam + impact.settle,
        );
      }

      /** Puan skor kutusuna yazılır; haneler tek seferde döner */
      const landScore = () => {
        onScoreLandRef.current?.();
        if (bonusPoints > 0) onBonusLandRef.current?.();
      };

      tl.to({}, { duration: PRE_FLY_HOLD });

      const flyAt = tl.duration();
      const scoreBox = readScoreTarget(targetId);

      if (!scoreBox) {
        tl.add(startSceneExit, flyAt);
        tl.to(
          [...layerRefs.current, labelEl, bonusEl].filter((el) => el !== null),
          { opacity: 0, scale: 0.5, duration: 0.35, ease: "power2.in" },
          flyAt,
        );
        tl.add(landScore);
        return;
      }

      const target = { x: scoreBox.x - frame.left, y: scoreBox.y - frame.top };

      /** Öndeki sayı skor kutusuna vardığı an = Figma'daki uçuş karesi */
      const snapshotDuration = SCORE_FLIGHT_SNAPSHOT * FLY_STEP;

      /** Etiket ve bonus kutusu sayıların arasında aynı yolu izler, yolda söner */
      const flyTag = (el: HTMLElement, delaySteps: number) => {
        const offset = {
          x: Number(gsap.getProperty(el, "x")) - base.x,
          y: Number(gsap.getProperty(el, "y")) - base.y,
        };
        const proxy = { u: 0 };
        let tilt: number | null = null;
        tl.to(
          proxy,
          {
            u: SCORE_FLIGHT_STEPS,
            duration: SCORE_FLIGHT_STEPS * FLY_STEP,
            ease: "none",
            onUpdate: () => {
              tilt ??= Number(gsap.getProperty(el, "rotation"));
              const pose = sampleFlight(flight, 0, proxy.u);
              gsap.set(el, {
                x: base.x + pose.x * (target.x - base.x) + offset.x * pose.scale,
                y: base.y + pose.y * (target.y - base.y) + offset.y * pose.scale,
                scale: pose.scale,
                rotation: tilt + pose.rotation * TAG_TURN,
                opacity: gsap.utils.clamp(
                  0,
                  1,
                  (TAG_FADE_END - proxy.u) / (TAG_FADE_END - TAG_FADE_START),
                ),
              });
            },
          },
          flyAt + delaySteps * FLY_STEP,
        );
      };
      if (labelEl) flyTag(labelEl, TAG_DELAY_STEPS);
      if (bonusEl) flyTag(bonusEl, TAG_DELAY_STEPS + 1);

      tl.add(startSceneExit, flyAt + snapshotDuration);
      // Öndeki sayı kutuya girdiği an
      tl.add(landScore, flyAt + (SCORE_FLIGHT_STEPS - 1) * FLY_STEP);

      // Üstteki (kırmızı) önde; hepsi aynı yolu eşit arayla izler
      layerRefs.current.forEach((layer, i) => {
        if (!layer) return;
        const proxy = { u: 0 };

        tl.to(
          proxy,
          {
            u: SCORE_FLIGHT_STEPS,
            duration: SCORE_FLIGHT_STEPS * FLY_STEP,
            ease: "none",
            onUpdate: () => {
              const pose = sampleFlight(flight, i, proxy.u);
              gsap.set(layer, {
                x: base.x + pose.x * (target.x - base.x),
                y:
                  base.y +
                  pose.y * (target.y - base.y) +
                  layerOffset(i) * pose.stackOffset,
                xPercent: -50,
                yPercent: -50,
                scale: pose.scale,
                rotation: pose.rotation,
                opacity: pose.opacity,
              });
            },
          },
          flyAt + (SCORE_STACK_LAYERS - 1 - i) * FLY_STEP,
        );
      });

      tl.to({}, { duration: LAND_HOLD });
    }, root);

    return () => {
      ctx.revert();
    };
  }, [placement, points, label, labelTier, bonusPoints, targetId]);

  return (
    <div
      ref={rootRef}
      className="pointer-events-none fixed inset-0 z-50 overflow-visible"
    >
      {SCORE_STACK_COLORS.map((color, i) => (
        <span
          key={color}
          ref={(el) => {
            layerRefs.current[i] = el;
          }}
          className="pointer-events-none absolute left-0 top-0 whitespace-nowrap"
          style={{
            fontFamily: "var(--font-planc), serif",
            fontWeight: 500,
            fontSize: scoreFontSize(charCount),
            lineHeight: 1,
            WebkitTextStroke: "1.5px #1A1A1A",
            color,
            opacity: 0,
            transformOrigin: "50% 50%",
            zIndex: i + 1,
          }}
        >
          {text}
        </span>
      ))}

      {label && (
        <div
          ref={labelRef}
          className="pointer-events-none absolute left-0 top-0 border border-[#1A1A1A] whitespace-nowrap"
          data-score-label
          style={{
            fontFamily: "var(--font-planc), serif",
            fontWeight: 600,
            fontSize: scoreFontSize(charCount, LABEL_RATIO),
            lineHeight: 0.7,
            color: "#1A1A1A",
            backgroundColor: labelColor,
            padding: LABEL_PAD,
            zIndex: SCORE_STACK_LAYERS + 2,
          }}
        >
          <span className="block">{label}</span>
        </div>
      )}

      {bonusLabel && (
        <div
          ref={bonusRef}
          className="pointer-events-none absolute left-0 top-0 border border-[#1A1A1A] whitespace-nowrap"
          style={{
            fontFamily: "var(--font-planc), serif",
            fontWeight: 600,
            fontSize: scoreFontSize(charCount, BONUS_RATIO),
            lineHeight: 0.7,
            color: "#1A1A1A",
            backgroundColor: bonusColor,
            padding: LABEL_PAD,
            zIndex: SCORE_STACK_LAYERS + 3,
          }}
        >
          <span className="block">{bonusLabel}</span>
        </div>
      )}
    </div>
  );
}
