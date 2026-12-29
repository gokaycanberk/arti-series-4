import { Firestore } from "@google-cloud/firestore";
import { IdentityPoolClient } from "google-auth-library";
import { headers } from "next/headers";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

import { SCOREBOARD_SIZE, type ScoreboardEntry } from "@/lib/scoreboard";

/**
 * Puan tablosunun veritabanı (Firestore). Yalnızca sunucuda çalışır;
 * tarayıcı veritabanına doğrudan bağlanmaz.
 */

const COLLECTION = "scores";
const DELETE_BATCH = 400;
/** Belge adı ters zamanla başlar: eşit puanda önce oynayan üstte sıralanır */
const TIME_CEILING = 10 ** 14;

interface Connection {
  authClient?: IdentityPoolClient;
  db: Firestore;
  /** Oyun oturumlarını imzalar */
  signingKey: Buffer;
}

let connection: Connection | null = null;

function readSetting(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

/**
 * Anahtar dosyası yok: Vercel'in her isteğe eklediği kısa ömürlü kimlik,
 * Google'da yalnızca puan tablosuna erişen hesabın geçici iznine çevrilir.
 */
function createVercelAuthClient() {
  const account = readSetting("SCOREBOARD_SERVICE_ACCOUNT");
  return new IdentityPoolClient({
    type: "external_account",
    audience: readSetting("SCOREBOARD_IDENTITY_PROVIDER"),
    subject_token_type: "urn:ietf:params:oauth:token-type:jwt",
    token_url: "https://sts.googleapis.com/v1/token",
    service_account_impersonation_url: `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${account}:generateAccessToken`,
    scopes: ["https://www.googleapis.com/auth/datastore"],
    subject_token_supplier: {
      getSubjectToken: async () => {
        const token = (await headers()).get("x-vercel-oidc-token");
        if (!token) throw new Error("x-vercel-oidc-token is missing");
        return token;
      },
    },
  });
}

function connect(): Connection {
  if (connection) return connection;

  // Yerel deneme veritabanı (npm run db) — gerçek anahtar gerekmez
  if (
    process.env.NODE_ENV !== "production" &&
    process.env.FIRESTORE_EMULATOR_HOST
  ) {
    connection = {
      db: new Firestore({ projectId: "demo-good-eye-club" }),
      signingKey: createHash("sha256").update("emulator").digest(),
    };
    return connection;
  }

  const projectId = readSetting("SCOREBOARD_PROJECT_ID");
  const databaseId = readSetting("SCOREBOARD_DATABASE_ID");
  // Bu, artistudyo.com'un canlı veritabanı — asla bağlanılmaz
  if (projectId === "arti-studyo" && databaseId === "(default)") {
    throw new Error("The scoreboard must not use the arti-studyo default database");
  }
  const authClient = process.env.VERCEL ? createVercelAuthClient() : undefined;
  connection = {
    authClient,
    db: new Firestore({
      projectId,
      databaseId,
      // gRPC kurulumu beklenmez, ilk istek hızlı döner
      preferRest: true,
      ...(authClient ? { authClient } : {}),
    }),
    signingKey: createHash("sha256")
      .update(readSetting("SCOREBOARD_SECRET"))
      .digest(),
  };
  return connection;
}

/**
 * Geçici izin sorgudan önce alınır (geçerliyse bellekten gelir): Google kimliği
 * reddederse Firestore'un içinde istek asılı kalıyor, burada düzgün hata verir.
 */
async function openDb(): Promise<Firestore> {
  const { db, authClient } = connect();
  if (authClient) {
    try {
      await authClient.getAccessToken();
    } catch (error) {
      throw new Error(`Google login failed: ${(error as Error).message}`);
    }
  }
  return db;
}

/* ─── Oyun oturumu ─── */

export interface ScoreSession {
  startedAt: number;
  nonce: string;
}

function sign(payload: string): string {
  return createHmac("sha256", connect().signingKey)
    .update(payload)
    .digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(a), hash(b));
}

export function createSessionToken(): string {
  const payload = `${Date.now()}.${randomBytes(9).toString("hex")}`;
  return `${payload}.${sign(payload)}`;
}

export function readSessionToken(token: unknown): ScoreSession | null {
  if (typeof token !== "string") return null;
  const match = /^(\d{13})\.([0-9a-f]{18})\.([\w-]{43})$/.exec(token);
  if (!match) return null;
  const [, startedAt, nonce, signature] = match;
  if (!safeEqual(sign(`${startedAt}.${nonce}`), signature!)) return null;
  return { startedAt: Number(startedAt), nonce: nonce! };
}

export function isClearKey(value: string | null): boolean {
  const expected = process.env.SCOREBOARD_CLEAR_KEY;
  return Boolean(
    expected && value && safeEqual(value, encodeURIComponent(expected)),
  );
}

/* ─── Kayıtlar ─── */

async function readTop(limit: number) {
  const snapshot = await (await openDb())
    .collection(COLLECTION)
    .orderBy("score", "desc")
    .limit(limit)
    .get();
  return snapshot.docs.map((doc) => {
    const { hex, score, avatarSrc } = doc.data() as ScoreboardEntry;
    return { id: doc.id, entry: { hex, score, avatarSrc } };
  });
}

/** Tablo bu süre bellekten verilir; art arda istek veritabanını yormaz */
const TOP_CACHE_MS = 5000;
let topCache: { at: number; entries: Promise<ScoreboardEntry[]> } | null = null;

export function getTopScores(): Promise<ScoreboardEntry[]> {
  if (topCache && Date.now() - topCache.at < TOP_CACHE_MS) {
    return topCache.entries;
  }
  const entries = readTop(SCOREBOARD_SIZE).then((rows) =>
    rows.map(({ entry }) => entry),
  );
  const cached = { at: Date.now(), entries };
  topCache = cached;
  entries.catch(() => {
    if (topCache === cached) topCache = null;
  });
  return entries;
}

/**
 * Puanı kaydeder, oyuncudan önceki ilk 10'u döndürür. Belge adı oturumdan
 * gelir: aynı oyun iki kez gönderilse de tek kayıt olur.
 */
export async function saveScore(
  session: ScoreSession,
  entry: ScoreboardEntry,
): Promise<ScoreboardEntry[]> {
  const id = `${TIME_CEILING - session.startedAt}-${session.nonce}`;
  const top = await readTop(SCOREBOARD_SIZE + 1);
  try {
    await (await openDb())
      .collection(COLLECTION)
      .doc(id)
      .create({ ...entry, createdAt: new Date() });
  } catch (error) {
    // gRPC ve REST aynı durumu farklı kodla bildirir
    const { code } = error as { code?: number };
    if (code !== 6 && code !== 409) throw error;
  }
  return top
    .filter((row) => row.id !== id)
    .slice(0, SCOREBOARD_SIZE)
    .map((row) => row.entry);
}

export async function clearScores(): Promise<number> {
  const db = await openDb();
  topCache = null;
  let removed = 0;
  for (;;) {
    const snapshot = await db.collection(COLLECTION).limit(DELETE_BATCH).get();
    if (snapshot.empty) return removed;
    const batch = db.batch();
    snapshot.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
    removed += snapshot.size;
  }
}
