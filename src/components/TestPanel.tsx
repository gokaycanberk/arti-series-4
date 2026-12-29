"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import ScoreSideReveal from "@/components/games/ScoreSideReveal";
import { AVATAR_FACE_VARIANTS } from "@/lib/avatarFaces";
import { MARATHON_MAX_SCORE } from "@/lib/scoreRing";
import { clearScoreboard } from "@/lib/scoreboardClient";
import { isMuted, onMuteChange, setMuted } from "@/lib/sound";
import {
  getPanelKey,
  getTestAutoPlay,
  previewScore,
  requestFinishRound,
  setTestAutoPlay,
} from "@/lib/testMode";
import { useGameStore } from "@/stores/gameStore";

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
  onScoresCleared: () => void;
}

const SAMPLE_SCORES = [1000, 820, 550, 400, 200, 0];
/** Tabloya yazılacak örnek puanlar; null = rastgele */
const SAMPLE_RESULTS = [12800, 6900, 1300, null];

const CLEAR_KEY_STORAGE = "gec-test-clear-key";
const CLEAR_CONFIRM_MS = 4000;

/** Her örnek kayıt ayrı bir oyuncu gibi görünsün */
function becomeRandomPlayer() {
  const value = Math.floor(Math.random() * 0x1000000);
  const face = Math.floor(Math.random() * AVATAR_FACE_VARIANTS.length);
  useGameStore
    .getState()
    .setNickname(`#${value.toString(16).padStart(6, "0").toUpperCase()}`);
  useGameStore.setState({ avatarFaceSrc: AVATAR_FACE_VARIANTS[face]! });
}

type ClearState = "idle" | "confirm" | "busy" | "wrong" | "error" | number;

function clearLabel(state: ClearState): string {
  if (typeof state === "number") return `${state} kayıt silindi`;
  return {
    idle: "CLEAR DB",
    confirm: "Emin misin? Hepsi silinir",
    busy: "Siliniyor…",
    wrong: "Şifre yanlış",
    error: "Silinemedi",
  }[state];
}

function ClearDbButton({ onCleared }: { onCleared: () => void }) {
  const [state, setState] = useState<ClearState>("idle");

  useEffect(() => {
    if (state === "idle" || state === "busy") return;
    const timer = window.setTimeout(() => setState("idle"), CLEAR_CONFIRM_MS);
    return () => window.clearTimeout(timer);
  }, [state]);

  const handleClick = async () => {
    if (state !== "confirm") {
      setState("confirm");
      return;
    }
    const key =
      getPanelKey() ??
      window.sessionStorage.getItem(CLEAR_KEY_STORAGE) ??
      window.prompt("CLEAR DB şifresi");
    if (!key) {
      setState("idle");
      return;
    }
    setState("busy");
    try {
      const removed = await clearScoreboard(key);
      if (removed === null) {
        window.sessionStorage.removeItem(CLEAR_KEY_STORAGE);
        setState("wrong");
        return;
      }
      window.sessionStorage.setItem(CLEAR_KEY_STORAGE, key);
      setState(removed);
      onCleared();
    } catch {
      setState("error");
    }
  };

  return (
    <button
      type="button"
      className={`${BUTTON} w-full ${state === "confirm" ? "bg-[#FF3355]" : ""}`}
      disabled={state === "busy"}
      onClick={() => void handleClick()}
    >
      {clearLabel(state)}
    </button>
  );
}

const BUTTON =
  "cursor-pointer border border-[#1A1A1A] px-2 py-1 disabled:cursor-default disabled:opacity-35 enabled:hover:bg-[#1A1A1A] enabled:hover:text-white";

/** Yalnızca test modunda görünür — bkz. lib/testMode */
export function TestPanel({
  games,
  current,
  onJump,
  onSkipRound,
  onResults,
  onScoresCleared,
}: TestPanelProps) {
  const [open, setOpen] = useState(false);
  const soundOff = useSyncExternalStore(onMuteChange, isMuted, () => false);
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
        className="fixed bottom-[52px] left-3 md:left-[50px] z-[10000] font-mono text-[11px] leading-tight text-[#1A1A1A]"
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
            </div>

            <div>
              <p className="mb-1">Puan tablosu: örnek oyuncu kaydet</p>
              <div className="mb-1 flex gap-1">
                {SAMPLE_RESULTS.map((score) => (
                  <button
                    key={score ?? "random"}
                    type="button"
                    className={`${BUTTON} flex-1 !px-0`}
                    onClick={() => {
                      becomeRandomPlayer();
                      onResults(
                        score ??
                          Math.floor(Math.random() * (MARATHON_MAX_SCORE + 1)),
                      );
                    }}
                  >
                    {score ?? "Rastgele"}
                  </button>
                ))}
              </div>
              <ClearDbButton onCleared={onScoresCleared} />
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
                checked={!soundOff}
                onChange={(e) => setMuted(!e.target.checked)}
              />
              Ses ve müzik (M)
            </label>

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
