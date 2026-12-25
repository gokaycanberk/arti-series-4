"use client";

import type { CSSProperties } from "react";
import type { LeaderboardEntry } from "@/lib/mockLeaderboard";
import { PLAYER_CARD_W } from "@/components/marathon-results/constants";

export interface ScoreboardPlayer {
  hex: string;
  score: number;
  avatarSrc: string;
}

interface ScoreboardTableProps {
  entries: LeaderboardEntry[];
  /** İlk 10'a girdiyse — tablonun hemen altında bekler, sırasına tırmanır */
  player?: ScoreboardPlayer | null;
}

/** Satır yüksekliği (alt çizgi dahil) */
export const BOARD_ROW_H = 43;
const HEADER_H = 56;
const RANK_W = 149;
const AVATAR_W = 150;
const HEX_W = 149;
const DEFAULT_FACE = "/Avatar_Set/face/face.png";

const textStyle = {
  fontFamily: "var(--font-planc), serif",
  color: "#1A1A1A",
  fontSize: 20,
} as const;

const cellClass = "flex shrink-0 items-center border-[#1A1A1A]";

function formatHex(hex: string): string {
  const normalized = hex.startsWith("#") ? hex : `#${hex}`;
  return normalized.toUpperCase();
}

function EntryCells({
  accent,
  avatarSrc,
  hex,
  score,
}: {
  accent: string;
  avatarSrc: string;
  hex: string;
  score: number;
}) {
  return (
    <>
      <div
        className={`${cellClass} justify-center border-r`}
        style={{ width: AVATAR_W, backgroundColor: accent }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={avatarSrc}
          alt=""
          className="rounded-full border border-[#1A1A1A] bg-[#E5E5E5] object-cover"
          style={{ width: 42, height: 42 }}
        />
      </div>
      <div
        className={`${cellClass} border-r`}
        style={{ ...textStyle, width: HEX_W, paddingLeft: 11.5, fontWeight: 450 }}
      >
        <span className="whitespace-nowrap">
          <span style={{ fontWeight: 800 }}>HEX</span>
          {formatHex(hex)}
        </span>
      </div>
      <div
        className={`${cellClass} flex-1 justify-center font-extrabold tabular-nums`}
        style={{ ...textStyle, letterSpacing: "0.14em" }}
      >
        {score}
      </div>
    </>
  );
}

function slotStyle(slot: number): CSSProperties {
  return { top: slot * BOARD_ROW_H, height: BOARD_ROW_H };
}

/**
 * Sıra numaraları sabit; oyuncu bilgileri ayrı katmanda — satırlar sıralama
 * panelindeki gibi birbirinin yerine kayabilsin.
 */
export function ScoreboardTable({ entries, player }: ScoreboardTableProps) {
  const rowClass =
    "absolute right-0 flex border-b border-[#1A1A1A] bg-[#E5E5E5]";

  return (
    <div
      className="box-border border border-[#1A1A1A] bg-[#E5E5E5]"
      style={{ width: PLAYER_CARD_W }}
    >
      <div
        className="box-border flex items-center justify-center border-b border-[#1A1A1A] font-extrabold"
        style={{ ...textStyle, height: HEADER_H }}
      >
        SCOREBOARD
      </div>

      {/* Son satırın alt çizgisi yerine kutunun kendi kenarı görünür */}
      <div
        className="relative overflow-hidden"
        style={{ height: entries.length * BOARD_ROW_H - 1 }}
      >
        {entries.map((entry, slot) => (
          <div
            key={entry.rank}
            className="absolute left-0 flex items-center justify-center border-b border-r border-[#1A1A1A] font-extrabold"
            style={{ ...textStyle, ...slotStyle(slot), width: RANK_W }}
          >
            {entry.rank}⚑
          </div>
        ))}

        {entries.map((entry, slot) => (
          <div
            key={entry.rank}
            data-board-row
            className={rowClass}
            style={{ ...slotStyle(slot), left: RANK_W }}
          >
            <EntryCells
              accent={entry.accent}
              avatarSrc={DEFAULT_FACE}
              hex={entry.hex}
              score={entry.score}
            />
          </div>
        ))}

        {player ? (
          <div
            data-board-player
            className={`${rowClass} z-[1]`}
            style={{
              ...slotStyle(entries.length),
              left: RANK_W,
              boxShadow: "0 -1px 0 #1A1A1A",
            }}
          >
            <EntryCells
              accent={formatHex(player.hex)}
              avatarSrc={player.avatarSrc}
              hex={player.hex}
              score={player.score}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
