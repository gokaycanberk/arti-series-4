/** Figma canvas — Desktop frames (1920×1080) */
export const DESIGN_W = 1920;
export const DESIGN_H = 1080;

/** Ellipse14 — node 80:2547 (Figma referans) */
export const BADGE_PX = 693;

export const PLAYER_CARD_W = 598;
export const PLAYER_CARD_H = 147;
/** border-box iç alan: 596 = 298 + 298 */
export const PLAYER_CARD_LEFT_W = 298;
export const PLAYER_CARD_RIGHT_W = 298;
export const PLAYER_CARD_TOP_H = 72;
export const PLAYER_CARD_BOTTOM_H = 73;

export const PLAYER_AVATAR_PX = 99.379;
/** Skor kartı avatar — yüzün tamamı görünsün diye hafif zoom out */
export const PLAYER_AVATAR_FACE_SCALE = 0.88;

/**
 * PNG halka görüntüleme boyutu (Figma 693px referans).
 * Asset iç boşluğu biraz dar; kart yazıya binmesin diye hafif büyütülür.
 */
export const RING_DISPLAY_PX = 770;

/** Skor kartı halka merkezinde — PNG halka boyutuna göre */
export const CARD_OFFSET_X = (RING_DISPLAY_PX - PLAYER_CARD_W) / 2;
export const CARD_OFFSET_Y = RING_DISPLAY_PX / 2 - PLAYER_CARD_H / 2;

/** Skorboard: header 56 + 10 satır × 34 */
export const SCOREBOARD_HEADER_H = 56;
export const SCOREBOARD_ROW_H = 34;
export const SCOREBOARD_ROWS = 10;
export const SCOREBOARD_H =
  SCOREBOARD_HEADER_H + SCOREBOARD_ROWS * SCOREBOARD_ROW_H;

/** Skorboard ↔ oyuncu kartı arası (tasarım px, scale ile çarpılır) */
export const STACK_GAP_PX = 50;
export const SCOREBOARD_CARD_GAP = STACK_GAP_PX;

/** Skorboard + boşluk + oyuncu kartı */
export const RESULTS_STACK_H =
  SCOREBOARD_H + SCOREBOARD_CARD_GAP + PLAYER_CARD_H;
export const RESULTS_STACK_W = PLAYER_CARD_W;

/** Butonlar sabit kalır — skorboard üstü 20px yukarı (200→180) */
export const RESULTS_STACK_LIFT = 20;

export const INTRO_Y = 67;
export const CARD_DROP = 140;

/** Figma 80:2570 — HUD hex kutusu (1920×1080) */
export const INTRO_HEX_HUD_X_RATIO = 2 / 3;
export const INTRO_HEX_HUD_X_OFFSET = 19;
export const INTRO_HEX_HUD_Y = 329;
export const INTRO_HEX_HUD_W = 196;
export const INTRO_HEX_HUD_H = 34;
export const INTRO_HEX_HUD_FONT = 20;

/** Kart hex hücresi */
export const INTRO_HEX_CARD_FONT = 35;

/** Giriş animasyon süreleri (saniye) */
export const INTRO_BLUR_DURATION = 0.7;
export const INTRO_HUD_EXIT_START = 0.3;
export const INTRO_HUD_EXIT_DURATION = 0.6;
export const INTRO_CARD_IN_START = 0.7;
export const INTRO_CARD_IN_DURATION = 0.9;
export const INTRO_BADGE_START = 1.4;
/** Halkanın açılışı ve okunma süresi */
export const INTRO_BADGE_GROW = 1.2;
export const INTRO_BADGE_HOLD = 1.8;

export const BUTTON_HEIGHT = 77;
export const BUTTONS_BOTTOM = 32;

/** Skorboard üst boşluk — Figma 80:1307 y=214 @ 1080, lift düşülür */
export const RESULTS_TOP_PX = 180;

/** Kart altı → buton üstü (ekran px, scale ile çarpılır) */
export const CARD_BUTTON_GAP = STACK_GAP_PX;

/** Tablonun gerçek yüksekliği: kenarlar + başlık + 10 satır */
const BOARD_ACTUAL_H = 487;
const BUTTON_INVISIBLE_PAD = 8;

/** Tablo + kart + butonlar bloğu dikeyde ortalansın diye butonların alt payı */
export function getButtonsBottom(viewportH: number, scale: number): number {
  const blockH =
    (BOARD_ACTUAL_H + SCOREBOARD_CARD_GAP + PLAYER_CARD_H + STACK_GAP_PX) *
      scale +
    BUTTON_HEIGHT;
  // Buton çiziminin altındaki görünmez pay düşülür — blok gözle ortada durur
  return Math.max(
    BUTTONS_BOTTOM,
    Math.round((viewportH - blockH) / 2) - BUTTON_INVISIBLE_PAD,
  );
}

/** Halka görselinde bandın dış çapı / görsel genişliği */
const RING_VISIBLE_RATIO = 0.92;
const RING_SIDE_MARGIN = 8;

/** Halka sahnesi dar ekranda taşmasın diye kart + halka birlikte küçülür */
export function getRingFit(viewportW: number, scale: number): number {
  const ringW = RING_DISPLAY_PX * RING_VISIBLE_RATIO * scale;
  return Math.min(1, (viewportW - RING_SIDE_MARGIN * 2) / ringW);
}

/** Alt butonlar + kart arası için viewport payı */
export const BUTTONS_RESERVE = BUTTONS_BOTTOM + BUTTON_HEIGHT + CARD_BUTTON_GAP;

/** Figma koordinatını viewport pikseline çevir */
export function figmaYToViewport(figmaY: number, viewportH: number): number {
  return (figmaY / DESIGN_H) * viewportH;
}

export function figmaXToViewport(figmaX: number, viewportW: number): number {
  return (figmaX / DESIGN_W) * viewportW;
}

/**
 * Oyuncu kartının üst kenarı (ekran px).
 * Kart altı ↔ buton üstü = STACK_GAP_PX × scale.
 */
export function getPlayerCardTop(viewportH: number, scale: number): number {
  const gap = STACK_GAP_PX * scale;
  const cardBottom =
    viewportH - getButtonsBottom(viewportH, scale) - BUTTON_HEIGHT - gap;
  return cardBottom - PLAYER_CARD_H * scale;
}

/**
 * Skorboard bloğunu viewport'a sığdır.
 * Üst (Figma) + alt (butonlar) payları düşülür.
 */
export function getDesignScale(viewportW: number, viewportH: number): number {
  const pad = 48;
  const topReserve = figmaYToViewport(RESULTS_TOP_PX, viewportH);
  const availableW = viewportW - pad;
  const availableH = viewportH - topReserve - BUTTONS_RESERVE - pad;
  return Math.min(
    1,
    availableW / RESULTS_STACK_W,
    availableH / RESULTS_STACK_H,
  );
}
