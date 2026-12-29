"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import ColorPicker from "@/components/ColorPicker";
import { GameShell } from "@/components/GameShell";
import type { GameShellChildState } from "@/components/GameShell";
import OpticalPanic from "@/components/games/OpticalPanic";
import RetinaCheck from "@/components/games/RetinaCheck";
import BezierBrain from "@/components/games/BezierBrain";
import GradientGuru from "@/components/games/GradientGuru";
import UntitledProject from "@/components/games/UntitledProject";
import { MarathonResults } from "@/components/marathon-results/MarathonResults";
import {
  MARATHON_TOTAL_STEPS,
  computeMarathonStep,
  getMarathonRepeats,
} from "@/lib/marathon";
import { getMarathonDevConfig } from "@/lib/marathonDev";
import { OPTICAL_PANIC_FALL_SECONDS } from "@/lib/opticalPanicWords";
import { UNTITLED_SECONDS } from "@/lib/untitledProject";
import { toScoreboardEntry, type ScoreboardEntry } from "@/lib/scoreboard";
import {
  fetchScoreSession,
  fetchTopScores,
  submitScore,
} from "@/lib/scoreboardClient";
import { track } from "@/lib/analytics";
import { isTestMode } from "@/lib/testMode";
import { useTestMode } from "@/lib/useTestMode";
import {
  pickGradientGuruSession,
  type GradientGuruRound,
} from "@/lib/gradientGuruVariations";
import { useGameStore } from "@/stores/gameStore";

/** Yalnızca test modunda yüklenir */
const TestPanel = dynamic(
  () => import("@/components/TestPanel").then((mod) => mod.TestPanel),
  { ssr: false },
);

type Phase = "picking" | "transitioning" | "game" | "results";

type MarathonEntry = {
  resetKey: string;
  name: string;
  duration: number;
  Component: React.ComponentType<{
    gameKey: string;
    isPlaying: boolean;
    shellReady: boolean;
    onAnswer: (correct: boolean) => void;
    onGameStart: () => void;
    onIntroComplete: () => void;
    addRoundScore: (points: number) => void;
    onGameComplete?: () => void;
    round: number;
    timeLeft: number;
    sequenceIndex?: number;
    sessionPicks?: readonly GradientGuruRound[];
  }>;
};

/** Maraton sırası — avatar seçimi sonrası 4 oyun ×3, Untitled ×1. */
const MARATHON_GAMES: MarathonEntry[] = [
  {
    resetKey: "optical-panic",
    name: "OPTICAL PANIC",
    duration: OPTICAL_PANIC_FALL_SECONDS,
    Component: OpticalPanic,
  },
  {
    resetKey: "retina-check",
    name: "RETINA CHECK",
    duration: 30,
    Component: RetinaCheck,
  },
  {
    resetKey: "bezier-brain",
    name: "BEZIER BRAIN",
    duration: 60,
    Component: BezierBrain,
  },
  {
    resetKey: "gradient-guru",
    name: "GRADIENT GURU",
    duration: 20,
    Component: GradientGuru,
  },
  {
    resetKey: "untitled-project",
    name: "UNTITLED-1",
    duration: UNTITLED_SECONDS,
    Component: UntitledProject,
  },
];

const MARATHON_DEV = getMarathonDevConfig(MARATHON_GAMES.length);

const TEST_GAMES = MARATHON_GAMES.map((game, i) => ({
  id: game.resetKey,
  name: game.name,
  rounds: getMarathonRepeats(i),
}));

/**
 * Adres yalnızca sayfa ilk yüklenince okunur; ana sayfadan yeni oyuna girerken
 * Next önceki oyunun adresini getirebiliyor, oyun oradan açılmasın
 */
let testUrlRead = false;

/**
 * Bulunulan yer adreste durur. HERKES İÇİN GEREKLİ: ses dosyası
 * (goodeyeclub_sound.js) hangi ekranda olduğunu buradan anlar; yazılmazsa
 * oyun içi sesler susar. Adresten tura dönmek yalnızca test modunda çalışır.
 */
function writeGameUrl(game: string, round?: number) {
  const params = new URLSearchParams({ game });
  if (round) params.set("round", String(round));
  window.history.replaceState(null, "", `?${params}`);
}

function getInitialPhase(): Phase {
  if (MARATHON_DEV.skipToResults) return "results";
  if (MARATHON_DEV.startAtGame) return "game";
  return "picking";
}

export default function OnboardingPage() {
  const testMode = useTestMode();
  const lastGameIndex = MARATHON_GAMES.length - 1;
  const devStartIndex = MARATHON_DEV.skipToResults
    ? lastGameIndex
    : MARATHON_DEV.startGameIndex;

  const [phase, setPhase] = useState<Phase>(getInitialPhase);
  const [gameIndex, setGameIndex] = useState(devStartIndex);
  const [attemptIndex, setAttemptIndex] = useState(0);
  const [completedRounds, setCompletedRounds] = useState(() => {
    if (MARATHON_DEV.skipToResults) return MARATHON_GAMES.length;
    if (MARATHON_DEV.startAtGame) return devStartIndex;
    return computeMarathonStep(devStartIndex, 0);
  });
  const [marathonScore, setMarathonScore] = useState(() => {
    if (MARATHON_DEV.skipToResults || MARATHON_DEV.startAtGame) {
      return MARATHON_DEV.mockScore;
    }
    return 0;
  });
  const marathonScoreRef = useRef(
    MARATHON_DEV.skipToResults || MARATHON_DEV.startAtGame
      ? MARATHON_DEV.mockScore
      : 0,
  );
  const [gradientSessionPicks, setGradientSessionPicks] = useState(() =>
    pickGradientGuruSession(),
  );

  /** Test panelinden her atlayışta artar; oyunu ve kabuğu sıfırdan kurar */
  const [testRun, setTestRun] = useState(0);
  const testRunRef = useRef(testRun);
  useEffect(() => {
    testRunRef.current = testRun;
  }, [testRun]);

  useEffect(() => {
    useGameStore.getState().hydrateNicknameFromStorage();
    useGameStore.getState().pickAvatarFace();
  }, []);

  /* ── Puan tablosu ── */
  const [board, setBoard] = useState<ScoreboardEntry[] | null>(null);
  const scoreSessionRef = useRef<Promise<string> | null>(null);
  /** Her sonuç ekranında artar — önceki oyunun geç gelen yanıtı yok sayılır */
  const boardRunRef = useRef(0);

  const startScoreSession = useCallback(() => {
    const session = fetchScoreSession();
    session.catch(() => {});
    scoreSessionRef.current = session;
  }, []);

  /** Tabloyu getirir; save açıksa puanı da kaydeder. Hata olursa oyun akışı sürer. */
  const loadBoard = useCallback((score: number, save: boolean) => {
    const run = ++boardRunRef.current;
    const { nickname, avatarFaceSrc: face } = useGameStore.getState();
    const session = scoreSessionRef.current;
    scoreSessionRef.current = null;
    setBoard(null);

    const submit = async () => {
      const token = await (session ?? fetchScoreSession()).catch(() =>
        fetchScoreSession(),
      );
      return submitScore({ ...toScoreboardEntry(nickname, score, face), token });
    };
    (save ? submit().catch(fetchTopScores) : fetchTopScores())
      .then((entries) => {
        if (boardRunRef.current === run) setBoard(entries);
      })
      .catch((error: unknown) => console.warn("scoreboard", error));
  }, []);

  const activeGame = MARATHON_GAMES[gameIndex] ?? MARATHON_GAMES[0]!;
  const ActiveComponent = activeGame.Component;
  const avatarFaceSrc = useGameStore((s) => s.avatarFaceSrc);

  const handleScoreAdd = useCallback((points: number) => {
    if (testRunRef.current !== testRun) return;
    setMarathonScore((prev) => {
      const next = prev + points;
      marathonScoreRef.current = next;
      return next;
    });
  }, [testRun]);

  const handleTransitionStart = () => {
    setPhase("transitioning");
  };

  const handleTransitionComplete = () => {
    startScoreSession();
    track("marathon_start");
    setPhase("game");
  };

  const handleGameComplete = useCallback(() => {
    // Panelden atlandıysa eski oyunun geç gelen "bitti" sinyalini yok say
    if (testRunRef.current !== testRun) return;
    const game = MARATHON_GAMES[gameIndex];
    if (!game) return;

    setCompletedRounds((prev) => prev + 1);
    track("round_complete", { game: game.resetKey, round: attemptIndex + 1 });

    const repeats = getMarathonRepeats(gameIndex);
    const nextAttempt = attemptIndex + 1;

    if (nextAttempt < repeats) {
      setAttemptIndex(nextAttempt);
      return;
    }

    if (gameIndex < MARATHON_GAMES.length - 1) {
      const nextIndex = gameIndex + 1;
      if (MARATHON_GAMES[nextIndex]?.resetKey === "gradient-guru") {
        setGradientSessionPicks(pickGradientGuruSession());
      }
      setGameIndex(nextIndex);
      setAttemptIndex(0);
      return;
    }

    setPhase("results");
    useGameStore.getState().addMarathonScore(marathonScoreRef.current);
    track("marathon_complete", { score: marathonScoreRef.current });
    loadBoard(marathonScoreRef.current, true);
  }, [gameIndex, attemptIndex, testRun, loadBoard]);

  const jumpToRound = useCallback((nextGame: number, nextAttempt: number) => {
    setGameIndex(nextGame);
    setAttemptIndex(nextAttempt);
    setCompletedRounds(computeMarathonStep(nextGame, nextAttempt));
    setGradientSessionPicks(pickGradientGuruSession());
    setTestRun((prev) => prev + 1);
    setPhase("game");
  }, []);

  const jumpToResults = useCallback((testScore?: number) => {
    if (testScore !== undefined || marathonScoreRef.current === 0) {
      const next = testScore ?? MARATHON_DEV.mockScore;
      marathonScoreRef.current = next;
      setMarathonScore(next);
    }
    setGameIndex(MARATHON_GAMES.length - 1);
    setAttemptIndex(0);
    setCompletedRounds(MARATHON_TOTAL_STEPS);
    setTestRun((prev) => prev + 1);
    setPhase("results");
    // Yalnızca panelden seçilen örnek puan kaydedilir; sayfa yenilemek kaydetmez
    loadBoard(marathonScoreRef.current, testScore !== undefined);
  }, [loadBoard]);

  const skipRound = useCallback(() => {
    if (attemptIndex + 1 < getMarathonRepeats(gameIndex)) {
      jumpToRound(gameIndex, attemptIndex + 1);
    } else if (gameIndex + 1 < MARATHON_GAMES.length) {
      jumpToRound(gameIndex + 1, 0);
    } else {
      jumpToResults();
    }
  }, [gameIndex, attemptIndex, jumpToRound, jumpToResults]);

  // Test modu — ?game=bezier-brain&round=2 veya ?game=results
  useEffect(() => {
    const readUrl = !testUrlRead && isTestMode();
    testUrlRead = true;
    if (readUrl) {
      const params = new URLSearchParams(window.location.search);
      const id = params.get("game");
      const index = TEST_GAMES.findIndex((game) => game.id === id);
      if (id === "results") {
        queueMicrotask(() => jumpToResults());
        return;
      }
      if (index >= 0) {
        const round = Math.floor(Number(params.get("round"))) || 1;
        const attempt = Math.min(Math.max(round, 1), TEST_GAMES[index]!.rounds) - 1;
        queueMicrotask(() => jumpToRound(index, attempt));
        return;
      }
    }
    if (phase === "game") {
      writeGameUrl(TEST_GAMES[gameIndex]!.id, attemptIndex + 1);
    } else if (phase === "results") {
      writeGameUrl("results");
    } else if (window.location.search) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, [phase, gameIndex, attemptIndex, jumpToRound, jumpToResults]);

  const handlePlayAgain = useCallback(() => {
    track("play_again");
    if (MARATHON_DEV.startAtGame && !MARATHON_DEV.skipToResults) {
      setPhase("game");
      setGameIndex(devStartIndex);
      setAttemptIndex(0);
      setCompletedRounds(devStartIndex);
      setMarathonScore(MARATHON_DEV.mockScore);
      marathonScoreRef.current = MARATHON_DEV.mockScore;
      return;
    }

    setPhase("picking");
    setGameIndex(0);
    setAttemptIndex(0);
    setCompletedRounds(0);
    setMarathonScore(0);
    setGradientSessionPicks(pickGradientGuruSession());
    marathonScoreRef.current = 0;
    useGameStore.getState().resetMarathon();
  }, [devStartIndex]);

  return (
    <div className="fixed inset-0 h-dvh w-screen overflow-hidden bg-[#E8E8E8]">
      <div
        id="flash-overlay"
        className="fixed inset-0 z-[9999] pointer-events-none"
        style={{ backgroundColor: "white", opacity: 0 }}
      />

      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        id="face-reveal"
        src={avatarFaceSrc}
        alt="face"
        className="fixed z-[9998] pointer-events-none"
        style={{
          width: "160px",
          height: "160px",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%) scale(0)",
          opacity: 0,
          borderRadius: "50%",
        }}
      />

      {(phase === "picking" || phase === "transitioning") && (
        <ColorPicker
          onTransitionStart={handleTransitionStart}
          onTransitionComplete={handleTransitionComplete}
          isTransitioning={phase === "transitioning"}
        />
      )}

      {(phase === "game" || phase === "results") && (
        <GameShell
          key={`shell-${testRun}`}
          resetKey={`${activeGame.resetKey}-${gameIndex}-${attemptIndex}`}
          gameName={activeGame.name}
          description={undefined}
          duration={activeGame.duration}
          marathonStep={completedRounds}
          initialScore={marathonScore}
          onScoreAdd={handleScoreAdd}
          gameHidden={phase === "results"}
        >
          {({
            isPlaying,
            shellReady,
            onAnswer,
            addRoundScore,
            endGame,
            startGame,
            onIntroComplete,
            round,
            timeLeft,
          }: GameShellChildState) => (
            <ActiveComponent
              key={`${activeGame.resetKey}-${attemptIndex}`}
              gameKey={activeGame.resetKey}
              isPlaying={isPlaying}
              shellReady={shellReady}
              onAnswer={onAnswer}
              onGameStart={startGame}
              onIntroComplete={onIntroComplete}
              addRoundScore={addRoundScore}
              onGameComplete={handleGameComplete}
              round={round}
              timeLeft={timeLeft}
              {...(activeGame.resetKey === "optical-panic"
                ? { sequenceIndex: attemptIndex, attemptIndex, endGame }
                : {})}
              {...(activeGame.resetKey === "retina-check"
                ? { sequenceIndex: attemptIndex, attemptIndex }
                : {})}
              {...(activeGame.resetKey === "bezier-brain"
                ? { sequenceIndex: attemptIndex, attemptIndex }
                : {})}
              {...(activeGame.resetKey === "gradient-guru"
                ? {
                    sequenceIndex: attemptIndex,
                    attemptIndex,
                    sessionPicks: gradientSessionPicks,
                  }
                : {})}
              {...(activeGame.resetKey === "untitled-project"
                ? { endGame, attemptIndex }
                : {})}
            />
          )}
        </GameShell>
      )}

      {phase === "results" && (
        <MarathonResults
          score={marathonScore}
          board={board}
          onPlayAgain={handlePlayAgain}
          key={`results-${testRun}`}
          instant={MARATHON_DEV.instantResults}
          freezeScene={MARATHON_DEV.freezeScene}
        />
      )}

      {testMode && (
        <TestPanel
          games={TEST_GAMES}
          current={phase === "game" ? { gameIndex, attemptIndex } : null}
          onJump={jumpToRound}
          onSkipRound={skipRound}
          onResults={jumpToResults}
          onScoresCleared={() => {
            boardRunRef.current++;
            setBoard(null);
          }}
        />
      )}
    </div>
  );
}
