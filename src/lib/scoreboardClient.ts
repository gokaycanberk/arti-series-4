import type { ScoreboardEntry, ScoreSubmission } from "@/lib/scoreboard";
import { getPanelKey } from "@/lib/testMode";

/** Tarayıcı tarafı — /api/scoreboard çağrıları */

const TIMEOUT_MS = 8000;

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${path} ${response.status}`);
  return (await response.json()) as T;
}

export async function fetchTopScores(): Promise<ScoreboardEntry[]> {
  const { entries } = await call<{ entries: ScoreboardEntry[] }>(
    "/api/scoreboard",
  );
  return entries;
}

export async function fetchScoreSession(): Promise<string> {
  const { token } = await call<{ token: string }>("/api/scoreboard/session", {
    method: "POST",
  });
  return token;
}

/** Test paneli açıksa isteğe şifresi eklenir */
function panelHeaders(key = getPanelKey()): Record<string, string> {
  return key ? { "x-panel-key": encodeURIComponent(key) } : {};
}

/** Puanı kaydeder; oyuncudan önceki ilk 10 döner. Bir kez yeniden dener. */
export async function submitScore(
  submission: ScoreSubmission,
): Promise<ScoreboardEntry[]> {
  const send = () =>
    call<{ entries: ScoreboardEntry[] }>("/api/scoreboard", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...panelHeaders() },
      body: JSON.stringify(submission),
    });
  const { entries } = await send().catch(send);
  return entries;
}

/** Silinen kayıt sayısı; şifre yanlışsa null */
export async function clearScoreboard(key: string): Promise<number | null> {
  const response = await fetch("/api/scoreboard", {
    method: "DELETE",
    headers: panelHeaders(key),
  });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error(String(response.status));
  return ((await response.json()) as { removed: number }).removed;
}
