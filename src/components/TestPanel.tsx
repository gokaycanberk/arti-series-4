"use client";

import { useEffect, useRef, useState } from "react";

import ScoreSideReveal from "@/components/games/ScoreSideReveal";
import {
  getTestAutoPlay,
  previewScore,
  requestFinishRound,
  setTestAutoPlay,
} from "@/lib/testMode";

export interface TestPanelGame {
  id: string;
  name: string;
  rounds: number;
}

interface TestPanelProps {
  games: readonly TestPanelGame[];
  /** Oynanan oyun; renk seçimi ve sonuç ekranında null */
  current: { gameIndex: number; attemptIndex: number } | null;
  onJump: (gameIndex: number, attemptIndex: number) => void;
  onSkipRound: () => void;
  onResults: (score?: number) => void;
}

const SAMPLE_SCORES = [1000, 820, 550, 400, 200, 0];
/** Sonuç tablosunda denenecek yerler */
const SAMPLE_RESULTS = [
  { label: "1.", score: 12800 },
  { label: "5.", score: 6900 },
  { label: "10.", score: 1300 },
  { label: "Dışı", score: 900 },
];

const BUTTON =
  "cursor-pointer border border-[#1A1A1A] px-2 py-1 disabled:cursor-default disabled:opacity-35 enabled:hover:bg-[#1A1A1A] enabled:hover:text-white";

/** Yalnızca test modunda görünür — bkz. lib/testMode */
export function TestPanel({
  games,
  current,
  onJump,
  onSkipRound,
  onResults,
}: TestPanelProps) {
  const [open, setOpen] = useState(false);
  const [autoPlay, setAutoPlay] = useState(getTestAutoPlay);
  const [sample, setSample] = useState<{
    points: number;
    bonus: number;
    run: number;
  } | null>(null);

  const isBezier = current && games[current.gameIndex]?.id === "bezier-brain";

  const actionsRef = useRef({ playing: false, onSkipRound });
  useEffect(() => {
    actionsRef.current = { playing: current !== null, onSkipRound };
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.target instanceof Element && e.target.closest("input, textarea")) {
        return;
      }
      const { playing, onSkipRound: skip } = actionsRef.current;
      const key = e.key.toLowerCase();
      if (key === "t") setOpen((prev) => !prev);
      else if (key === "n" && playing) skip();
      else if (key === "f" && playing) requestFinishRound();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      {sample && (
        <ScoreSideReveal
          key={sample.run}
          points={sample.points}
          bonus={{ label: "SPEED BONUS", points: sample.bonus }}
          placement={isBezier ? "right" : "center"}
          onScoreLand={() => previewScore(sample.points + sample.bonus)}
          onComplete={() => setSample(null)}
        />
      )}

      <div
        id="test-panel"
        className="fixed bottom-[18px] left-3 md:left-[70px] z-[10000] font-mono text-[11px] leading-tight text-[#1A1A1A]"
      >
        {open && (
          <div className="mb-2 flex w-[270px] flex-col gap-3 border border-[#1A1A1A] bg-white p-3">
            <div className="flex flex-col gap-1">
              {games.map((game, gameIndex) => (
                <div key={game.id} className="flex items-center gap-1">
                  <span className="flex-1">{game.name}</span>
                  {Array.from({ length: game.rounds }, (_, attemptIndex) => {
                    const active =
                      current?.gameIndex === gameIndex &&
                      current.attemptIndex === attemptIndex;
                    return (
                      <button
                        key={attemptIndex}
                        type="button"
                        aria-label={`${game.name} tur ${attemptIndex + 1}`}
                        className={`${BUTTON} ${active ? "bg-[#DFFFD1]" : ""}`}
                        onClick={() => onJump(gameIndex, attemptIndex)}
                      >
                        {attemptIndex + 1}
                      </button>
                    );
                  })}
                </div>
              ))}
              <button type="button" className={BUTTON} onClick={() => onResults()}>
                Sonuç ekranı
              </button>
              <div className="flex gap-1">
                {SAMPLE_RESULTS.map(({ label, score }) => (
                  <button
                    key={label}
                    type="button"
                    className={`${BUTTON} flex-1`}
                    onClick={() => onResults(score)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-1">
              <button
                type="button"
                className={`${BUTTON} flex-1`}
                disabled={!current}
                onClick={requestFinishRound}
              >
                Süreyi bitir (F)
              </button>
              <button
                type="button"
                className={`${BUTTON} flex-1`}
                disabled={!current}
                onClick={onSkipRound}
              >
                Turu geç (N)
              </button>
            </div>

            <div>
              <p className="mb-1">Puan animasyonunu oynat</p>
              <div className="flex gap-1">
                {SAMPLE_SCORES.map((points) => (
                  <button
                    key={points}
                    type="button"
                    className={`${BUTTON} flex-1 !px-0`}
                    disabled={!current}
                    onClick={() =>
                      setSample((prev) => ({
                        points,
                        bonus: 0,
                        run: (prev?.run ?? 0) + 1,
                      }))
                    }
                  >
                    {points}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className={`${BUTTON} mt-1 w-full`}
                disabled={!current}
                onClick={() =>
                  setSample((prev) => ({
                    points: 820,
                    bonus: 70,
                    run: (prev?.run ?? 0) + 1,
                  }))
                }
              >
                820 + SPEED BONUS
              </button>
            </div>

            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={autoPlay}
                onChange={(e) => {
                  setAutoPlay(e.target.checked);
                  setTestAutoPlay(e.target.checked);
                }}
              />
              PLAY! ekranını kendiliğinden geç
            </label>
          </div>
        )}

        <button
          type="button"
          className={`${BUTTON} bg-white`}
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
        >
          TEST (T)
        </button>
      </div>
    </>
  );
}
