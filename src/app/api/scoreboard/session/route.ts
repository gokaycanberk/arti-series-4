import { isRateLimited, tooMany } from "@/lib/server/guard";
import { createSessionToken } from "@/lib/server/scoreboardStore";

/** Aynı adresten 10 dakikada başlatılabilecek oyun */
const MAX_SESSIONS = 60;

/** Maraton başlarken alınır; puan bu oturumla kaydedilir */
export async function POST(request: Request) {
  if (isRateLimited(request, "session", MAX_SESSIONS)) return tooMany();
  try {
    return Response.json({ token: createSessionToken() });
  } catch (error) {
    console.error("scoreboard session", error);
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}
