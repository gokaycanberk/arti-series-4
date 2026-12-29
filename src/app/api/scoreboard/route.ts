import { AVATAR_FACE_VARIANTS } from "@/lib/avatarFaces";
import type { ScoreboardEntry } from "@/lib/scoreboard";
import { MARATHON_MAX_SCORE } from "@/lib/scoreRing";
import {
  clearScores,
  getTopScores,
  isClearKey,
  readSessionToken,
  saveScore,
} from "@/lib/server/scoreboardStore";
import { ALWAYS_TEST } from "@/lib/testMode";

/** 13 tur bundan kısa sürede bitirilemez (test modunda aranmaz) */
const MIN_GAME_MS = 60_000;
const MAX_GAME_MS = 6 * 60 * 60_000;

/** Aynı adresten art arda gönderim sınırı — bellekte, adres saklanmaz */
const RATE_WINDOW_MS = 10 * 60_000;
const RATE_MAX = 30;
const recentPosts = new Map<string, number[]>();

function isRateLimited(request: Request): boolean {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (!ip) return false;
  const now = Date.now();
  if (recentPosts.size > 5000) recentPosts.clear();
  const recent = (recentPosts.get(ip) ?? []).filter(
    (at) => now - at < RATE_WINDOW_MS,
  );
  recent.push(now);
  recentPosts.set(ip, recent);
  return recent.length > RATE_MAX;
}

function readEntry(body: Record<string, unknown>): ScoreboardEntry | null {
  const { hex, score, avatarSrc } = body;
  if (typeof hex !== "string" || !/^#[0-9A-F]{6}$/.test(hex)) return null;
  if (typeof score !== "number" || !Number.isInteger(score)) return null;
  if (score < 0 || score > MARATHON_MAX_SCORE) return null;
  const face = AVATAR_FACE_VARIANTS.find((src) => src === avatarSrc);
  return face ? { hex, score, avatarSrc: face } : null;
}

function unavailable(action: string, error: unknown) {
  console.error(`scoreboard ${action}`, error);
  return Response.json({ error: "unavailable" }, { status: 503 });
}

/** Yerelde ya da test panelinin şifresiyle gelen istek */
function isTestRequest(request: Request): boolean {
  return ALWAYS_TEST || isClearKey(request.headers.get("x-panel-key"));
}

/** İlk 10 */
export async function GET() {
  try {
    return Response.json(
      { entries: await getTopScores() },
      {
        headers: {
          "Cache-Control":
            "public, max-age=0, s-maxage=5, stale-while-revalidate=10",
        },
      },
    );
  } catch (error) {
    return unavailable("read", error);
  }
}

/** Oyun sonu puanı — yanıt, oyuncu eklenmeden önceki ilk 10 */
export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return Response.json({ error: "invalid" }, { status: 400 });
  }
  const fields = body as Record<string, unknown>;
  const entry = readEntry(fields);
  if (!entry) return Response.json({ error: "invalid" }, { status: 400 });

  const isTest = isTestRequest(request);
  try {
    const session = readSessionToken(fields.token);
    const age = session ? Date.now() - session.startedAt : -1;
    if (
      !session ||
      age < 0 ||
      age > MAX_GAME_MS ||
      (!isTest && age < MIN_GAME_MS)
    ) {
      return Response.json({ error: "session" }, { status: 403 });
    }
    if (!isTest && isRateLimited(request)) {
      return Response.json({ error: "rate" }, { status: 429 });
    }
    return Response.json({ entries: await saveScore(session, entry) });
  } catch (error) {
    return unavailable("save", error);
  }
}

/** Test paneli CLEAR DB — yalnızca doğru şifreyle */
export async function DELETE(request: Request) {
  if (!isClearKey(request.headers.get("x-panel-key"))) {
    return Response.json({ error: "key" }, { status: 401 });
  }
  try {
    return Response.json({ removed: await clearScores() });
  } catch (error) {
    return unavailable("clear", error);
  }
}
