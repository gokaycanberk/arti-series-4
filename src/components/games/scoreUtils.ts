import { UNTITLED_SAVES_FOR_MAX } from "@/lib/untitledProject";

const MAX_DISTANCE = 150;

export function scoreFromDistance(distance: number): number {
  const d = Math.min(Math.abs(distance), MAX_DISTANCE);
  return Math.round(1000 * (1 - d / MAX_DISTANCE));
}

/**
 * Oyuncu hiç uğraşmadan geçtiyse puanın bu kadarı kalır — harfi kendi hâline
 * bırakmak ya da DONE'a hemen basmak yüksek puan getirmesin
 */
export const IDLE_SCORE_RATIO = 0.5;

/** Optical Panic — artan her saniyenin ek puanı */
const SPEED_BONUS_PER_SECOND = 10;
/** Bu puanın altında hız bonusu yok — isabetsiz acele ödüllenmesin */
const SPEED_BONUS_MIN_POINTS = 300;
/** Bonusla birlikte bir turun tavanı */
const MAX_ROUND_POINTS = 1000;

export function speedBonus(points: number, secondsLeft: number): number {
  if (points < SPEED_BONUS_MIN_POINTS) return 0;
  const bonus = Math.max(0, Math.round(secondsLeft)) * SPEED_BONUS_PER_SECOND;
  return Math.min(bonus, MAX_ROUND_POINTS - points);
}

interface NormalizedPoint {
  x: number;
  y: number;
}

/** İki noktanın doğru konuma ortalama px sapması — en iyi eşleşmeyi seçer */
export function averageGradientMissPx(
  guesses: readonly NormalizedPoint[],
  correct: readonly NormalizedPoint[],
  stageW: number,
  stageH: number,
): number {
  const dist = (a: NormalizedPoint, b: NormalizedPoint) =>
    Math.hypot((a.x - b.x) * stageW, (a.y - b.y) * stageH);

  // Noktalar değiştirilebilir: guess'leri correct'lere iki olası eşlemeden
  // hangisi daha küçük toplam veriyorsa onu kullan (çapraz yerleştirme cezalanmasın)
  const straight = dist(guesses[0]!, correct[0]!) + dist(guesses[1]!, correct[1]!);
  const swapped = dist(guesses[0]!, correct[1]!) + dist(guesses[1]!, correct[0]!);
  return Math.min(straight, swapped) / 2;
}

const MOVE_THRESHOLD_PX = 5;

/** Oyuncu noktalardan en az birini oynadı mı? */
export function hasUserMovedGuesses(
  startGuesses: readonly NormalizedPoint[],
  currentGuesses: readonly NormalizedPoint[],
  stageW: number,
  stageH: number,
): boolean {
  for (let i = 0; i < 2; i++) {
    const dx = (currentGuesses[i]!.x - startGuesses[i]!.x) * stageW;
    const dy = (currentGuesses[i]!.y - startGuesses[i]!.y) * stageH;
    if (Math.hypot(dx, dy) > MOVE_THRESHOLD_PX) return true;
  }
  return false;
}

/**
 * Gradient Guru — sürekli puanlama (100–1000).
 *
 * Sapma, sahne köşegenine göre normalize edilir (ekran boyutundan bağımsız).
 * Yakın temasları iyi ödüllendirir, ama uzak tahminlerde hızlıca tabana iner.
 * Basamak yok; oyuncu her piksel iyileştirmeyi puanda hisseder.
 */
export function scoreFromGradientDistance(
  avgDistancePx: number,
  stageW: number,
  stageH: number,
): number {
  const MIN_SCORE = 100;
  const MAX_SCORE = 1000;
  const RANGE = MAX_SCORE - MIN_SCORE;
  /** Köşegenin ~%25'i = minimum puana denk gelen sapma */
  const maxDist = Math.hypot(stageW, stageH) * 0.25;
  if (maxDist <= 0) return MIN_SCORE;

  const t = Math.min(Math.max(avgDistancePx, 0) / maxDist, 1);
  const accuracy = Math.pow(1 - t, 1.4);
  return Math.round(MIN_SCORE + RANGE * accuracy);
}

/** Figma stack — alttan üste belirir (Desktop 11/13) */
export const SCORE_STACK_COLORS = [
  "#45EDE2",
  "#3AE091",
  "#4F8AFF",
  "#9255D4",
  "#FF57B3",
  "#FFD52E",
  "#FF9869",
  "#FF3355",
] as const;

export const SCORE_STACK_LAYERS = SCORE_STACK_COLORS.length;
/** Figma: katmanlar arası ~15px */
export const SCORE_STACK_STEP = 15;

/** Puan seviyesine göre etiketler — her seferinde içinden biri rastgele gelir */
const SCORE_LABELS = {
  great: ["UNREAL!", "CRAZY!", "EPIC!", "WILD!", "INSANE!"],
  good: ["SMOOTH!", "CLEAN!", "SOLID!", "NICE!", "SWEET!"],
  ok: ["OK!", "FINE!", "FAIR!", "ALRIGHT!", "COOL!"],
  bad: ["NOPE!", "OOPS!", "MISS!", "WHAT?", "REALLY?", "MEH!"],
} as const;

type ScoreTier = keyof typeof SCORE_LABELS;

export interface ScoreLabel {
  text: string;
  tier: ScoreTier;
}

function getScoreTier(points: number): ScoreTier | null {
  if (points >= 900) return "great";
  if (points >= 700) return "good";
  if (points >= 500) return "ok";
  return points < 300 ? "bad" : null;
}

const lastLabels: Partial<Record<ScoreTier, string>> = {};

/** Aynı seviyede art arda aynı kelime gelmez */
export function pickScoreLabel(points: number): ScoreLabel | null {
  const tier = getScoreTier(points);
  if (!tier) return null;
  const pool = SCORE_LABELS[tier].filter((text) => text !== lastLabels[tier]);
  return { text: pool[Math.floor(Math.random() * pool.length)]!, tier };
}

/** Etiket ekrana geldi — sıradaki puanda tekrar seçilmesin */
export function rememberScoreLabel({ text, tier }: ScoreLabel) {
  lastLabels[tier] = text;
}

/** Etiket çakılma şiddeti — en iyi puan en sert BAM */
export type LabelImpact = {
  startScale: number;
  overshoot: number;
  slam: number;
  settle: number;
  startRotation: number;
};

export function getLabelImpact(tier: ScoreTier): LabelImpact {
  switch (tier) {
    case "great":
      return {
        startScale: 4.2,
        overshoot: 1.24,
        slam: 0.07,
        settle: 0.055,
        startRotation: -28,
      };
    case "good":
      return {
        startScale: 3.4,
        overshoot: 1.16,
        slam: 0.085,
        settle: 0.065,
        startRotation: -24,
      };
    default:
      return {
        startScale: 3,
        overshoot: 1.12,
        slam: 0.095,
        settle: 0.07,
        startRotation: -22,
      };
  }
}

/** Untitled Project: kaydedilen sekme sayısı → 0–1000 puan */
export function scoreFromUntitledSaves(saved: number): number {
  return Math.min(Math.round((saved / UNTITLED_SAVES_FOR_MAX) * 1000), 1000);
}
