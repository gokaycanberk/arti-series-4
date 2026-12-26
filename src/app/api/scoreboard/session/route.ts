import { createSessionToken } from "@/lib/server/scoreboardStore";

/** Maraton başlarken alınır; puan bu oturumla kaydedilir */
export async function POST() {
  try {
    return Response.json({ token: createSessionToken() });
  } catch (error) {
    console.error("scoreboard session", error);
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}
