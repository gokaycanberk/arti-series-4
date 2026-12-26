/**
 * Gradient Guru — turlar kodla üretilir.
 * İki gizli nokta rastgele yerleşir; gradient tam o noktalardan hesaplanır,
 * bu yüzden doğru cevap ile görünen renk her zaman örtüşür.
 */

export interface GradientGuruPoint {
  x: number;
  y: number;
}

type Rgb = [number, number, number];
type ColorPair = readonly [string, string];

export interface GradientGuruRound {
  colors: ColorPair;
  /** Normalize (0–1) gizli noktalar — colors ile aynı sırada */
  points: readonly [GradientGuruPoint, GradientGuruPoint];
}

export const GRADIENT_GURU_SESSION_LENGTH = 3;

const TURQUOISE = "#45EDE2";
const GREEN = "#3AE091";
const BLUE = "#4F8AFF";
const PURPLE = "#9255D4";
const PINK = "#FF57B3";
const YELLOW = "#FFD52E";
const ORANGE = "#FF9966";
const RED = "#FF3355";

/** Skor renklerinden — birbirine çok yakın ve ortada griye dönen çiftler yok */
export const GRADIENT_GURU_COLOR_PAIRS: readonly ColorPair[] = [
  [GREEN, BLUE],
  [GREEN, YELLOW],
  [GREEN, PURPLE],
  [TURQUOISE, BLUE],
  [TURQUOISE, PURPLE],
  [TURQUOISE, YELLOW],
  [BLUE, PINK],
  [BLUE, RED],
  [PURPLE, RED],
  [PURPLE, PINK],
  [PURPLE, ORANGE],
  [PINK, YELLOW],
  [PINK, ORANGE],
  [RED, YELLOW],
];

/** Noktalar kenara yapışmaz — oyuncunun halkası da oraya ulaşabilir */
const POINT_MARGIN_X = 0.12;
const POINT_MARGIN_Y = 0.16;
/** Mesafeler kutu genişliği cinsinden; yükseklik/genişlik oranı yaklaşık */
const BOX_HEIGHT_RATIO = 0.58;
const MIN_POINT_GAP = 0.42;
const MIN_START_GAP = 0.25;
const MIN_START_TO_ANSWER = 0.2;

function gap(a: GradientGuruPoint, b: GradientGuruPoint): number {
  return Math.hypot(a.x - b.x, (a.y - b.y) * BOX_HEIGHT_RATIO);
}

function randomPoint(): GradientGuruPoint {
  return {
    x: POINT_MARGIN_X + Math.random() * (1 - 2 * POINT_MARGIN_X),
    y: POINT_MARGIN_Y + Math.random() * (1 - 2 * POINT_MARGIN_Y),
  };
}

function randomPair(
  isValid: (a: GradientGuruPoint, b: GradientGuruPoint) => boolean,
  fallback: [GradientGuruPoint, GradientGuruPoint],
): [GradientGuruPoint, GradientGuruPoint] {
  for (let i = 0; i < 500; i++) {
    const a = randomPoint();
    const b = randomPoint();
    if (isValid(a, b)) return [a, b];
  }
  return fallback;
}

/** Oturumun turları — renk çiftleri tekrar etmez */
export function pickGradientGuruSession(
  length = GRADIENT_GURU_SESSION_LENGTH,
): GradientGuruRound[] {
  const pairs = [...GRADIENT_GURU_COLOR_PAIRS];
  return Array.from({ length }, () => {
    const [colors] = pairs.splice(Math.floor(Math.random() * pairs.length), 1);
    return {
      colors: colors ?? GRADIENT_GURU_COLOR_PAIRS[0]!,
      points: randomPair(
        (a, b) => gap(a, b) >= MIN_POINT_GAP,
        [
          { x: 0.25, y: 0.3 },
          { x: 0.75, y: 0.7 },
        ],
      ),
    };
  });
}

/** Oyuncu halkalarının başlangıcı — üst üste ya da cevabın üstünde başlamaz */
export function pickGradientGuruStart(
  round: GradientGuruRound,
): [GradientGuruPoint, GradientGuruPoint] {
  return randomPair(
    (a, b) =>
      gap(a, b) >= MIN_START_GAP &&
      round.points.every(
        (p) =>
          gap(a, p) >= MIN_START_TO_ANSWER && gap(b, p) >= MIN_START_TO_ANSWER,
      ),
    [
      { x: 0.35, y: 0.5 },
      { x: 0.65, y: 0.5 },
    ],
  );
}

/* ─── Çizim ─── */

/** Renkler OKLab'de karışır — ara tonlar temiz kalır, çamurlaşmaz */
function hexToOklab(hex: string): Rgb {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function oklabToRgb([L, a, b]: Rgb): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((value) => {
    const c = Math.min(1, Math.max(0, value));
    return 255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
  }) as Rgb;
}

const RAMP_STEPS = 1024;

/**
 * İki noktalı gradient: her pikselin rengi iki noktaya uzaklığının karesiyle
 * karışır. Rengin en saf olduğu yer tam olarak noktanın kendisidir.
 */
export function drawGradientGuruRound(
  canvas: HTMLCanvasElement,
  round: GradientGuruRound,
  width: number,
  height: number,
) {
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx || width <= 0 || height <= 0) return;

  const from = hexToOklab(round.colors[0]);
  const to = hexToOklab(round.colors[1]);
  const ramp = new Float32Array((RAMP_STEPS + 1) * 3);
  for (let i = 0; i <= RAMP_STEPS; i++) {
    const t = i / RAMP_STEPS;
    ramp.set(
      oklabToRgb(from.map((v, k) => v + (to[k]! - v) * t) as Rgb),
      i * 3,
    );
  }

  const [p0, p1] = round.points;
  const x0 = p0.x * width;
  const y0 = p0.y * height;
  const x1 = p1.x * width;
  const y1 = p1.y * height;
  const image = ctx.createImageData(width, height);
  const { data } = image;

  let o = 0;
  for (let py = 0; py < height; py++) {
    const y = py + 0.5;
    for (let px = 0; px < width; px++) {
      const x = px + 0.5;
      const d0 = (x - x0) ** 2 + (y - y0) ** 2;
      const d1 = (x - x1) ** 2 + (y - y1) ** 2;
      const step = Math.round((d0 / (d0 + d1)) * RAMP_STEPS) * 3;
      // Yarım tonluk kumlama — renk geçişinde bant oluşmaz
      const noise = Math.random() - 0.5;
      data[o] = ramp[step]! + noise;
      data[o + 1] = ramp[step + 1]! + noise;
      data[o + 2] = ramp[step + 2]! + noise;
      data[o + 3] = 255;
      o += 4;
    }
  }
  ctx.putImageData(image, 0, 0);
}
