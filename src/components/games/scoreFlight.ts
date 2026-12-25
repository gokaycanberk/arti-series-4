/**
 * Puanın skor kutusuna uçuş yolu — Figma karelerinden okunan değerler (1920×1080).
 * Karedeki 8 renk, aynı yolun 8 ardışık durağıdır: turkuaz en geride, kırmızı önde.
 */

export type ScorePlacement = "center" | "right";

interface FlightKey {
  x: number;
  y: number;
  rotation: number;
  /** Rakam boyu (px), yığında 200 */
  size: number;
}

interface FlightSpec {
  /** Yığının ekrandaki yeri (0–1) */
  originX: number;
  originY: number;
  base: { x: number; y: number };
  /** Alttan üste, katman başına bir durak */
  keys: readonly FlightKey[];
  /** Uçarken katman opaklığı, alttan üste */
  opacity: readonly number[];
  /** Etiketin yığına göre yeri: çarptığında / uçuş karesinde */
  label: { x: number; y: number };
  labelFly: { x: number; y: number };
}

/** Skor kutusunun Figma'daki merkezi */
const TARGET = { x: 1774, y: 255 };
const STACK_SIZE = 200;

export const SCORE_FLIGHTS: Record<ScorePlacement, FlightSpec> = {
  /** Figma 13-1553 → 20-1918, 20-2525 */
  center: {
    originX: 960 / 1920,
    originY: 620 / 1080,
    base: { x: 960, y: 620 },
    keys: [
      { x: 969.6, y: 598, rotation: 12.88, size: 200 },
      { x: 1045.9, y: 467.6, rotation: 28.36, size: 200 },
      { x: 1144.7, y: 372.4, rotation: 42.59, size: 200 },
      { x: 1239.5, y: 325.3, rotation: 44.11, size: 180 },
      { x: 1302, y: 281.7, rotation: 50.05, size: 170 },
      { x: 1389, y: 254.9, rotation: 58.91, size: 150 },
      { x: 1475.5, y: 254.9, rotation: 61.42, size: 100 },
      { x: 1544.6, y: 271.3, rotation: 68.5, size: 50 },
    ],
    opacity: [0.2, 0.4, 0.6, 0.8, 1, 1, 1, 1],
    label: { x: 18, y: -54 },
    labelFly: { x: 52, y: -113 },
  },
  /** Figma 23-5307 → 23-5136 */
  right: {
    originX: 1535 / 1920,
    originY: 670 / 1080,
    base: { x: 1535, y: 670 },
    keys: [
      { x: 1535, y: 677, rotation: 0, size: 200 },
      { x: 1535, y: 647, rotation: 0, size: 200 },
      { x: 1535, y: 577, rotation: 0, size: 200 },
      { x: 1570, y: 500, rotation: 0, size: 170 },
      { x: 1582, y: 419, rotation: 0, size: 160 },
      { x: 1595.3, y: 345.1, rotation: 6.93, size: 150 },
      { x: 1657.6, y: 280.6, rotation: 10.79, size: 100 },
      { x: 1717.6, y: 239.2, rotation: 14.67, size: 50 },
    ],
    opacity: [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 1],
    label: { x: 11, y: -57 },
    labelFly: { x: 46, y: -50 },
  },
};

/** Öndeki katmanın Figma karesindeki durağı */
export const SCORE_FLIGHT_SNAPSHOT = 8;
/** Kareden sonra iki durak daha: skor kutusuna giriş */
export const SCORE_FLIGHT_STEPS = SCORE_FLIGHT_SNAPSHOT + 2;

/** Dar ekranda sağda yer yok — ortadan çıkar */
export function resolveScorePlacement(placement: ScorePlacement): ScorePlacement {
  return window.innerWidth < 768 ? "center" : placement;
}

function keyAt(flight: FlightSpec, index: number): FlightKey {
  if (index <= 0) return { ...flight.base, rotation: 0, size: STACK_SIZE };
  if (index <= SCORE_FLIGHT_SNAPSHOT) return flight.keys[index - 1]!;
  const last = flight.keys[SCORE_FLIGHT_SNAPSHOT - 1]!;
  if (index >= SCORE_FLIGHT_STEPS) {
    return { ...TARGET, rotation: last.rotation + 5, size: 25 };
  }
  return {
    x: (last.x + TARGET.x) / 2,
    y: (last.y + TARGET.y) / 2,
    rotation: last.rotation + 3,
    size: 38,
  };
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function catmullRom(a: number, b: number, c: number, d: number, t: number) {
  return (
    b +
    0.5 *
      t *
      (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
  );
}

/**
 * Katmanın yolun `u` durağındaki duruşu (0 = yığın, SCORE_FLIGHT_STEPS = skor).
 * x/y, yığın → skor mesafesinin oranıdır; stackOffset yığındaki yükseklik payı.
 */
export function sampleFlight(flight: FlightSpec, layer: number, u: number) {
  const i = Math.min(Math.floor(u), SCORE_FLIGHT_STEPS - 1);
  const t = u - i;
  const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map((k) => keyAt(flight, k)) as [
    FlightKey,
    FlightKey,
    FlightKey,
    FlightKey,
  ];

  const x = catmullRom(a.x, b.x, c.x, d.x, t);
  const y = catmullRom(a.y, b.y, c.y, d.y, t);

  // Yığındaki yükseklik farkı, katman kendi durağına varana dek erir
  const settle = Math.min(u / (layer + 1), 1);
  const trail = lerp(1, flight.opacity[layer] ?? 1, Math.min(u, 1));
  const fadeOut = Math.min(SCORE_FLIGHT_STEPS - u, 1);

  return {
    x: (x - flight.base.x) / (TARGET.x - flight.base.x),
    y: (y - flight.base.y) / (TARGET.y - flight.base.y),
    stackOffset: 1 - settle * settle * (3 - 2 * settle),
    rotation: lerp(b.rotation, c.rotation, t),
    scale: lerp(b.size, c.size, t) / STACK_SIZE,
    opacity: trail * fadeOut,
  };
}
