import { CARD_ASPECT } from '@/features/cards/card-face';
import { PACK_SIZE } from '@/game/rules';

/**
 * Screen positions for every stage of the opening. Plain numbers so worklets
 * can capture them.
 *
 * Stages: the sealed pack and the card stack share the stage center; revealed
 * cards wait in a small tray across the top; at the end all cards move to a
 * centered 3 + 2 spread.
 */
export interface PackLayout {
  width: number;
  height: number;
  cardW: number;
  cardH: number;
  stageX: number;
  stageY: number;
  packW: number;
  packH: number;
  trayY: number;
  trayXs: number[];
  trayScale: number;
  spreadXs: number[];
  spreadYs: number[];
  spreadScale: number;
  /** A card brought up to look at: centered between the top bar and its details below. */
  lookY: number;
  /** Its size, as a scale of the stage card. */
  lookScale: number;
}

/** Space reserved above the tray for the stats pill. */
const TOP_BAR = 48;
/** Space reserved at the bottom for the hint (with the lucky pack banner while revealing), the test toggles and the buttons. */
const BOTTOM_BAR = 168;
/** Space reserved at the bottom for a looked-at card's details panel and the test toggles. */
const LOOK_INFO = 228;
/** The most a looked-at card is enlarged. */
const MAX_LOOK_SCALE = 1.3;
const MARGIN = 12;
const TRAY_GAP = 8;
const SPREAD_GAP = 12;

export function computeLayout(width: number, height: number, insetTop: number, insetBottom: number): PackLayout {
  const top = insetTop + TOP_BAR;
  const bottom = height - insetBottom - BOTTOM_BAR;

  const traySlotW = (width - MARGIN * 2 - TRAY_GAP * (PACK_SIZE - 1)) / PACK_SIZE;
  const trayH = traySlotW * CARD_ASPECT;
  const trayXs = Array.from({ length: PACK_SIZE }, (_, i) => MARGIN + traySlotW / 2 + i * (traySlotW + TRAY_GAP));

  const stageTop = top + trayH + 24;
  const stageH = Math.max(bottom - stageTop, 200);
  const cardW = Math.min(width * 0.64, 300, (stageH - 40) / CARD_ASPECT);
  const cardH = cardW * CARD_ASPECT;

  const spreadAreaH = bottom - top;
  const spreadW = Math.min((width - MARGIN * 2 - SPREAD_GAP * 2) / 3, (spreadAreaH - SPREAD_GAP) / 2 / CARD_ASPECT);
  const spreadH = spreadW * CARD_ASPECT;
  const row1Y = top + (spreadAreaH - (spreadH * 2 + SPREAD_GAP)) / 2 + spreadH / 2;
  const row2Y = row1Y + spreadH + SPREAD_GAP;
  const colStep = spreadW + SPREAD_GAP;
  const cx = width / 2;

  const lookTop = top + 8;
  const lookH = Math.max(height - insetBottom - LOOK_INFO - lookTop, 200);
  const lookScale = Math.min(MAX_LOOK_SCALE, (width * 0.82) / cardW, (lookH - 8) / cardH);

  return {
    width,
    height,
    cardW,
    cardH,
    stageX: cx,
    stageY: stageTop + stageH / 2,
    packW: cardW * 1.1,
    packH: cardH * 1.16,
    trayY: top + trayH / 2,
    trayXs,
    trayScale: traySlotW / cardW,
    spreadXs: [cx - colStep, cx, cx + colStep, cx - colStep / 2, cx + colStep / 2],
    spreadYs: [row1Y, row1Y, row1Y, row2Y, row2Y],
    spreadScale: spreadW / cardW,
    lookY: lookTop + lookH / 2,
    lookScale,
  };
}
