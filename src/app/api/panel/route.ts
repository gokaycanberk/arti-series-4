import { isClearKey } from "@/lib/server/scoreboardStore";

/** Test panelinin şifresini doğrular */
export async function POST(request: Request) {
  if (isClearKey(request.headers.get("x-panel-key"))) {
    return Response.json({ ok: true });
  }
  console.warn("panel: wrong key", request.headers.get("x-forwarded-for"));
  return Response.json({ error: "key" }, { status: 401 });
}
