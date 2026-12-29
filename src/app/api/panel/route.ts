import { isRateLimited, tooMany } from "@/lib/server/guard";
import { isClearKey } from "@/lib/server/scoreboardStore";

/** 10 dakikada denenebilecek şifre sayısı */
const KEY_ATTEMPTS = 10;

/** Test panelinin şifresini doğrular */
export async function POST(request: Request) {
  if (isRateLimited(request, "key", KEY_ATTEMPTS)) return tooMany();
  if (isClearKey(request.headers.get("x-panel-key"))) {
    return Response.json({ ok: true });
  }
  return Response.json({ error: "key" }, { status: 401 });
}
