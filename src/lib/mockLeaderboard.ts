export interface LeaderboardEntry {
  rank: number;
  hex: string;
  score: number;
  /** Avatar sütunu arka plan rengi */
  accent: string;
}

/**
 * ÖRNEK VERİ — gerçek skorlar bağlanana kadar. Renkler Figma Desktop-114;
 * skorlar oradaki oranlarla maraton tavanına (13.000) ölçeklendi.
 */
export const MOCK_LEADERBOARD: LeaderboardEntry[] = [
  { rank: 1, hex: "#F7BEA0", score: 12_293, accent: "#F7BEA0" },
  { rank: 2, hex: "#86B4A3", score: 10_918, accent: "#86B4A3" },
  { rank: 3, hex: "#D04F82", score: 9_703, accent: "#D04F82" },
  { rank: 4, hex: "#F74F0D", score: 8_168, accent: "#F74F0D" },
  { rank: 5, hex: "#7E39DC", score: 6_793, accent: "#7E39DC" },
  { rank: 6, hex: "#81E45C", score: 5_849, accent: "#81E45C" },
  { rank: 7, hex: "#A70561", score: 4_335, accent: "#A70561" },
  { rank: 8, hex: "#FFF460", score: 3_682, accent: "#FFF460" },
  { rank: 9, hex: "#18BFF0", score: 1_630, accent: "#AAB6FF" },
  { rank: 10, hex: "#401D93", score: 1_252, accent: "#401D93" },
];

export function buildLeaderboard(): LeaderboardEntry[] {
  return MOCK_LEADERBOARD;
}

/** Skorun tabloda alacağı yer (0 = birinci); ilk 10'a giremezse null. */
export function findLeaderboardSlot(
  entries: readonly LeaderboardEntry[],
  score: number,
): number | null {
  const slot = entries.findIndex((entry) => score > entry.score);
  return slot === -1 ? null : slot;
}
