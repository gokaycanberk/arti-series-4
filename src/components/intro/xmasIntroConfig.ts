/** Noel girişi — ölçüler verilen good-eye-club-giris.html dosyasından */

/** Logo elipsinin yarıçapları (SVG birimi) */
export const LOGO_RX = 318;
export const LOGO_RY = 154;
/** Logo yükseklik / genişlik oranı (şapka hariç) */
export const LOGO_ASPECT = LOGO_RY / LOGO_RX;

/** Halka renkleri — dıştan içe */
export const RING_COLORS = [
  "#30d98a",
  "#8a4fd0",
  "#ffcf30",
  "#ff9966",
  "#ff3355",
] as const;
export const RING_STEP = 5.3;
/** Tüm halkaların toplam kalınlığı; kapalıyken logo bu kadar küçüktür */
export const RINGS_W = RING_COLORS.length * RING_STEP;

/** Logo içindeki GOOD EYE / Club yerleşimi */
export const LOGO_TEXT = { height: 158, good: 45, gap: 8, offset: 13 } as const;

/**
 * Logo döngüsü — goodeyelogo.gif karelerinden ölçüldü (82 kare × 30 ms).
 * Süreler saniye.
 */
export const LOOP_DURATION = 2.46;

/**
 * Halkalar 90 ms arayla yüzün kenarından büyür. `slot`: durduğu yer (0 = en dış).
 * Beşinci halka ilk dalgayı kapatır, sonraki beşi son görünümü kurar.
 */
export const RING_WAVES = [
  { color: 0, slot: 0 },
  { color: 1, slot: 1 },
  { color: 2, slot: 2 },
  { color: 3, slot: 3 },
  { color: 4, slot: 0 },
  { color: 0, slot: 0 },
  { color: 1, slot: 1 },
  { color: 2, slot: 2 },
  { color: 3, slot: 3 },
  { color: 4, slot: 4 },
] as const;
export const RING_START = 0.15;
export const RING_STAGGER = 0.09;
export const RING_GROW = 1.1;
/** En dış halkanın kapanışı; içtekiler 30 ms arayla önce kapanır */
export const RING_CLOSE_START = 1.86;
export const RING_CLOSE_STAGGER = 0.03;
export const RING_CLOSE = 0.6;

export const EYE_OPEN = 0.5;
export const EYE_CLOSE = 0.3;
export const LOOK_MOVE = 0.4;

/** `looks`: [hareketin orta anı, x, y] — sonuncusu merkeze dönüş */
export const EYES = [
  { x: -91, y: -93, color: "#4590ff", open: 0.11, closed: 2.1, looks: [[0.41, 7, 0], [0.87, -8, 2], [1.38, -8, -3], [1.77, 0, 0]] },
  { x: 98, y: -91, color: "#c05a2b", open: 0.29, closed: 2.28, looks: [[0.5, -10, -2], [0.96, -10, 2], [1.425, 13, 0], [1.88, 0, 0]] },
  { x: -236, y: -17, color: "#4fd08a", open: 0.17, closed: 2.15, looks: [[0.55, -5.5, 2], [0.99, 6, -3], [1.425, 11, 0], [1.89, 0, 0]] },
  { x: 4, y: -33, color: "#8f8262", open: 0.2, closed: 2.19, looks: [[0.51, -14, 0], [0.95, 8, 1], [1.43, -1, 3], [1.85, 0, 0]] },
  { x: 242, y: 11, color: "#8f8262", open: 0.295, closed: 2.28, looks: [[0.48, -13, 0], [0.92, 9, 1], [1.4, 0, 2], [1.85, 0, 0]] },
  { x: 35, y: 27, color: "#4fd08a", open: 0.29, closed: 2.28, looks: [[0.63, -5, 3], [1.07, 8, -1], [1.545, -14, 0], [2.01, 0, 0]] },
  { x: -176, y: 54, color: "#c05a2b", open: 0.235, closed: 2.22, looks: [[0.41, 7, -2], [0.865, -9, 2], [1.34, -10, -1], [1.76, 0, 0]] },
  { x: 156, y: 74, color: "#4590ff", open: 0.17, closed: 2.16, looks: [[0.52, -7, 0], [0.93, -8, -2], [1.45, 8, -1], [1.9, 0, 0]] },
] as const;

/** Şapkanın logo kenarındaki açısı (derece) ve ölçeği */
export const HAT_ANGLE = (-26 * Math.PI) / 180;
export const HAT_SCALE = 0.88;
/** Şapka elipsin kenarına dik durur */
export const HAT_LEAN =
  (Math.atan2(Math.cos(HAT_ANGLE) / LOGO_RX, -Math.sin(HAT_ANGLE) / LOGO_RY) *
    180) /
  Math.PI;
