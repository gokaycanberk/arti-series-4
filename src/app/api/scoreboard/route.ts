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
import { isRateLimited, readSmallJson, tooMany } from "@/lib/server/guard";
import { ALWAYS_TEST } from "@/lib/testMode";

/** 13 tur bundan kısa sürede bitirilemez (test modunda aranmaz) */
const MIN_GAME_MS = 60_000;
const MAX_GAME_MS = 6 * 60 * 60_000;

/** Aynı adresten 10 dakikada kaydedilebilecek puan ve denenebilecek şifre */
const MAX_SAVES = 30;
const KEY_ATTEMPTS = 10;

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
  const body = await readSmallJson(request);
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
    if (!isTest && isRateLimited(request, "save", MAX_SAVES)) return tooMany();
    return Response.json({ entries: await saveScore(session, entry) });
  } catch (error) {
    return unavailable("save", error);
  }
}

/** Test paneli CLEAR DB — yalnızca doğru şifreyle */
export async function DELETE(request: Request) {
  if (isRateLimited(request, "key", KEY_ATTEMPTS)) return tooMany();
  if (!isClearKey(request.headers.get("x-panel-key"))) {
    return Response.json({ error: "key" }, { status: 401 });
  }
  try {
    return Response.json({ removed: await clearScores() });
  } catch (error) {
    return unavailable("clear", error);
  }
}
