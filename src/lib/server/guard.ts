/** Kötüye kullanıma karşı sınırlar — bellekte tutulur, adres saklanmaz */

const WINDOW_MS = 10 * 60_000;
const MAX_TRACKED = 20_000;
/** Aynı ağ geçidinden geçen tüm oyuncuların ortak sınırı, kişisel sınırın katı */
const SHARED_FACTOR = 50;

const hits = new Map<string, { count: number; resetAt: number }>();

function countHit(key: string, now: number): number {
  const current = hits.get(key);
  if (current && current.resetAt > now) return ++current.count;
  if (hits.size >= MAX_TRACKED) hits.clear();
  hits.set(key, { count: 1, resetAt: now + WINDOW_MS });
  return 1;
}

/**
 * Google'da adres listesi "oyuncu, ağ geçidi" biçimindedir. Oyuncunun adresi
 * uydurulabildiği için uydurulamayan son adres de ayrıca sayılır.
 */
export function isRateLimited(
  request: Request,
  name: string,
  max: number,
): boolean {
  const chain = (request.headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const last = chain.at(-1);
  if (!last) return false;
  const now = Date.now();
  const client = countHit(`${name}|${chain.at(-2) ?? last}`, now);
  const shared = countHit(`${name}|shared|${last}`, now);
  return client > max || shared > max * SHARED_FACTOR;
}

/** Gövdeyi okur; sınırı aşarsa kalanını beklemeden bırakır (null) */
export async function readSmallJson(
  request: Request,
  maxBytes = 4096,
): Promise<unknown> {
  if (Number(request.headers.get("content-length")) > maxBytes) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return null;
  }
}

export function tooMany() {
  return Response.json({ error: "rate" }, { status: 429 });
}
