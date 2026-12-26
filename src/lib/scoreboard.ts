import { DEFAULT_AVATAR_FACE } from "@/lib/avatarFaces";

/** Puan tablosu — sunucu ve ekran ortak tipleri */

export const SCOREBOARD_SIZE = 10;

export interface ScoreboardEntry {
  hex: string;
  score: number;
  avatarSrc: string;
}

export interface ScoreSubmission extends ScoreboardEntry {
  token: string;
}

export const SAMPLE_PLAYER_HEX = "#F7BEA0";

export function toScoreboardEntry(
  hex: string | null,
  score: number,
  avatarSrc: string | null,
): ScoreboardEntry {
  return {
    hex: (hex ?? SAMPLE_PLAYER_HEX).toUpperCase(),
    score,
    avatarSrc: avatarSrc ?? DEFAULT_AVATAR_FACE,
  };
}

/** Skorun tabloda alacağı yer (0 = birinci); ilk 10'a giremezse null. Eşitlikte önce gelen üstte. */
export function findScoreboardSlot(
  entries: readonly ScoreboardEntry[],
  score: number,
): number | null {
  const slot = entries.findIndex((entry) => score > entry.score);
  if (slot !== -1) return slot;
  return entries.length < SCOREBOARD_SIZE ? entries.length : null;
}
