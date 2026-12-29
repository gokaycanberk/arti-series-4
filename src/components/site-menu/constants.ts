export const MENU_INK = "#000000";

/** Koyu zeminli ekran (sonuçlar) bu değişkenlerle menüyü okunur tutar */
export const MENU_BAR_INK_VAR = "--menu-bar-ink";
export const MENU_BLUR_BG_VAR = "--menu-blur-bg";

/** Figma Desktop-117 — sol menü öğeleri */
export const MENU_ITEMS = [
  { id: "home", label: "HOME", href: "/" as const, external: false },
  {
    id: "why",
    label: "WHY?",
    href: null,
    external: false,
  },
  {
    id: "who",
    label: "WHO?",
    href: "https://www.artistudyo.com/about",
    external: true,
  },
  {
    id: "contact",
    label: "CONTACT",
    href: "https://www.artistudyo.com/contact",
    external: true,
  },
] as const;

/** Figma 1920×1080 — dikey konumlar (px) */
export const MENU_ITEM_TOPS = [253, 452, 651, 850] as const;

/** Dar ekranda yazılar küçüldüğü için satır aralığı da yazıya göre daralır */
const MENU_NARROW_STEP_EM = 1.35;

/** 1024px üstünde Figma konumu aynen korunur */
export function menuItemTop(index: number): string {
  const vh = (px: number) => `${(px / 1080) * 100}vh`;
  const first = vh(MENU_ITEM_TOPS[0]);
  return `min(${vh(MENU_ITEM_TOPS[index])}, calc(${first} + ${index * MENU_NARROW_STEP_EM}em + max(0px, 100vw - 1024px) * 99))`;
}

export const MENU_FONT_SIZE = 190;
/** En geniş öğe (CONTACT, hover'daki kalın hali) kenar boşlukları arasına sığar */
const MENU_WIDEST_EM = 4.85;
export const MENU_ITEM_FONT = `min(clamp(72px, ${(MENU_FONT_SIZE / 1080) * 100}vh, ${MENU_FONT_SIZE}px), calc((100vw - 2 * var(--side-inset)) / ${MENU_WIDEST_EM}))`;
export const MENU_LEFT = "calc(var(--side-inset) - 2px)";

export const MENU_BLUR_PX = 12;
export const MENU_BLUR_IN_DURATION = 0.45;
export const MENU_BLUR_OUT_DURATION = 0.35;
export const MENU_BLUR_BG = "rgba(229, 229, 229, 0.68)";

export const MENU_ITEM_STAGGER = 0.12;
export const MENU_ITEM_ENTER_DURATION = 0.85;
/** WHY tıklanınca sola yavaş kayış */
export const MENU_ITEM_EXIT_DURATION = 1.35;

/** Why panel — Figma Desktop-116/118/3990 */
export const WHY_BOX_W = 991;
export const WHY_BOX_H = 433;
export const WHY_BRACKET_SIZE = 67;
/** + görünür kalma süresi (sn) */
export const WHY_PLUS_HOLD = 0.6;
/** Açılış ve kapanış aynı hız */
export const WHY_PANEL_DURATION = 1.1;
/** WHY metninde bağlantı verilen ad */
export const WHY_LINK = {
  text: "Artı Stüdyo",
  href: "https://www.artistudyo.com",
} as const;
export const WHY_TEXT =
  "Because we wanted a little game to play ourselves. Then it got slightly out of hand. Now it’s our New Year’s gift to you: five graphic design games, since our beloved Artı Stüdyo turns five in 2027.\n\nWe spend our days on things “normal” people never notice: the space between two letters or an anchor point just off its curve… Good Eye Club is our playground for exactly that. No brief, no client, no revisions. Just a lil’ something to say Happy New Year to all our fellow nitpickers.";

/** Toggle çizgileri — küçültülmüş, orijinal konumda */
export const TOGGLE_BAR_W = 46;
export const TOGGLE_BAR_H = 8;
export const TOGGLE_BAR_GAP = 5;
export const TOGGLE_HIT_SIZE = 46;

/** Why geri ok — toggle ile orantılı */
export const SITE_MENU_BACK_FONT_SIZE = 52;
export const SITE_MENU_BACK_WIDTH = Math.round(TOGGLE_BAR_W * 1.48);

/** Figma Desktop-117/118/126 — köşe chrome */
export const SITE_CORNER_INSET = 50;

/** Toggle sarmalayıcı — orijinal Figma konumu */
export const SITE_MENU_TOGGLE_TOP = 30;
/** Telefonda simge logonun ortasına hizalanır: bu kadar yukarı */
const PHONE_MENU_LIFT = 13;
/** 767px ve altında kaldırılmış, üstünde orijinal konum */
function liftOnPhone(top: number): string {
  return `clamp(${top - PHONE_MENU_LIFT}px, calc((100vw - 767px) * 99), ${top}px)`;
}
export const SITE_MENU_TOGGLE_TOP_CSS = liftOnPhone(SITE_MENU_TOGGLE_TOP);
export const SITE_MENU_TOGGLE_LEFT = "var(--side-inset)";

/** Kapalı hamburger çizgileri — viewport tepesinden (orijinal Y) */
export const SITE_MENU_HAMBURGER_BAR1_TOP = SITE_CORNER_INSET;
export const SITE_MENU_HAMBURGER_BAR2_TOP =
  SITE_CORNER_INSET + TOGGLE_BAR_H + TOGGLE_BAR_GAP;

/** Açık + — orijinal Figma Y */
export const SITE_MENU_PLUS_CENTER_Y = 64;
export const SITE_MENU_PLUS_BAR_TOP = 58;

/** Geri ok — + ile aynı yatay eksen, sağ köşe */
export const SITE_MENU_BACK_TOP = liftOnPhone(SITE_MENU_PLUS_CENTER_Y);
export const SITE_MENU_BACK_RIGHT = "var(--side-inset)";
