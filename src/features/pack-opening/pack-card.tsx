import { BlurMask, Group, RoundedRect, vec, type SkImage } from '@shopify/react-native-skia';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { cardGeometry, type CardFonts } from '@/features/cards/card-face';
import { CardView, type Tilt } from '@/features/cards/card-view';
import type { CardDef } from '@/features/cards/types';

import type { PackLayout } from './layout';
import { clamp, clamp01, easeInOut, easeOut, lerp } from './motion';

/** Max card rotation from tilt, in radians (about 15°). */
const MAX_TILT = 0.26;

/** A card's offset from where the reveal puts it, in screen points. */
export interface Offset {
  x: number;
  y: number;
}

const NO_OFFSET: Offset = { x: 0, y: 0 };

/**
 * The reveal runs on a single number, `step`, from 0 to 2 × pack size + 1:
 *   step 2i → 2i+1   card i flips face up
 *   step 2i+1 → 2i+2 card i flies to its tray slot
 *   last step        every card moves from the tray to the final spread
 * Each card derives its whole pose from `step`, so skipping ahead or tapping
 * fast just retargets one animation.
 *
 * Two things move a card off that path. The top card follows the finger
 * while it's swiped (`swipe`), and a card swiped away keeps where it was let
 * go (`fling`) and curves from there into its tray slot. And any card can be
 * brought to the middle, large, to look at (`focus`).
 */

interface PackCardProps {
  index: number;
  card: CardDef;
  layout: PackLayout;
  fonts: CardFonts;
  faceImage: SkImage | null;
  backImage: SkImage | null;
  holoStrength: number;
  /** Glow color while this card waits face down on top, or null for no glow. */
  glowColor: string | null;
  step: SharedValue<number>;
  /** Where `step` is heading: says which card is on top of the stack. */
  stepTarget: SharedValue<number>;
  /** How far the top card is being dragged by a finger. */
  swipe: SharedValue<Offset>;
  /** Where each card was let go when swiped away, by index. */
  fling: SharedValue<Offset[]>;
  /** The card brought up to look at, or -1. */
  focus: SharedValue<number>;
  /** 0..1 how far the focused card has come up. */
  focusT: SharedValue<number>;
  /** Pack-open progress; cards rise out of the pack during the second half. */
  opened: SharedValue<number>;
  /** Index of the final spread step, i.e. 2 × pack size. */
  spreadStep: number;
  deviceTilt: SharedValue<Tilt>;
  dragTilt: SharedValue<Tilt>;
  clock: SharedValue<number>;
  /** The player didn't own this card before this pack. */
  isNew: boolean;
}

export function PackCard({
  index: i,
  card,
  layout: L,
  fonts,
  faceImage,
  backImage,
  holoStrength,
  glowColor,
  step,
  stepTarget,
  swipe,
  fling,
  focus,
  focusT,
  opened,
  spreadStep,
  deviceTilt,
  dragTilt,
  clock,
  isNew,
}: PackCardProps) {
  const g = cardGeometry(L.cardW);
  const center = vec(g.width / 2, g.height / 2);

  const pose = useDerivedValue(() => {
    const s = step.get();
    const flipT = clamp01(s - 2 * i);
    const moveT = easeInOut(clamp01(s - 2 * i - 1));
    const spreadT = easeInOut(clamp01(s - spreadStep));
    const rise = easeOut(clamp01((opened.get() - 0.25) / 0.75));

    // Stack (slightly fanned for depth) → tray slot → spread slot.
    let x = L.stageX + i * 1.5;
    let y = L.stageY + i * 2.5 + (1 - rise) * L.cardH * 0.35;
    let scale = 1;
    x = lerp(x, L.trayXs[i], moveT);
    y = lerp(y, L.trayY, moveT);
    scale = lerp(scale, L.trayScale, moveT);
    x = lerp(x, L.spreadXs[i], spreadT);
    y = lerp(y, L.spreadYs[i], spreadT);
    scale = lerp(scale, L.spreadScale, spreadT);

    // Lift toward the viewer mid-flip.
    const lift = Math.sin(Math.PI * flipT);
    scale *= (1 + 0.07 * lift) * (0.9 + 0.1 * rise);
    y -= L.cardH * 0.06 * lift;

    // Off the path: the finger on the top card, or where a swiped card was
    // let go, fading out as it reaches the tray.
    const target = stepTarget.get();
    const live = Math.floor(target / 2) === i && target < spreadStep ? swipe.get() : NO_OFFSET;
    const flung = fling.get()[i] ?? NO_OFFSET;
    const away = 1 - moveT;
    const ox = (live.x + flung.x) * away;
    const oy = (live.y + flung.y) * away;
    x += ox;
    y += oy;
    const spin = (ox / L.width) * 0.6;

    // Brought up to look at: to the middle, large.
    const looked = focus.get() === i ? focusT.get() : 0;
    x = lerp(x, L.stageX, looked);
    y = lerp(y, L.lookY, looked);
    scale = lerp(scale, L.lookScale, looked);
    if (rise <= 0) scale = 0; // still inside the pack: draw nothing

    // Finger drag tilts the card being looked at, or every card once spread.
    const held = Math.max(flipT * (1 - moveT), spreadT, looked);
    const dev = deviceTilt.get();
    const drag = dragTilt.get();
    const tx = clamp(dev.x + drag.x * held, -1, 1);
    const ty = clamp(dev.y + drag.y * held, -1, 1);
    const flipAngle = Math.PI * (1 - easeInOut(flipT));

    const waiting = clamp01(s - (2 * i - 1)) * (1 - flipT) * rise;
    const glow = waiting * (0.65 + 0.35 * Math.sin(clock.get() / 180));

    return { x, y, scale, spin, tx, ty, flipAngle, front: flipT > 0.5 ? 1 : 0, glow };
  });

  const transform = useDerivedValue(() => {
    const p = pose.get();
    return [
      { translateX: p.x - g.width / 2 },
      { translateY: p.y - g.height / 2 },
      { scale: p.scale },
      { rotate: p.spin },
      { perspective: 900 },
      { rotateY: p.flipAngle + p.tx * MAX_TILT },
      { rotateX: -p.ty * MAX_TILT },
    ];
  });
  const tilt = useDerivedValue(() => {
    const p = pose.get();
    return { x: p.tx, y: p.ty };
  });
  const frontVisible = useDerivedValue(() => pose.get().front);

  // The glow stays flat (no perspective) so its blur stays on Skia's fast path.
  const glowTransform = useDerivedValue(() => {
    const p = pose.get();
    return [
      { translateX: p.x - g.width / 2 },
      { translateY: p.y - g.height / 2 },
      { scale: p.glow > 0.01 ? p.scale * 1.04 : 0 },
    ];
  });
  const glowOpacity = useDerivedValue(() => pose.get().glow);

  return (
    <>
      {glowColor && (
        <Group transform={glowTransform} origin={center} opacity={glowOpacity}>
          <RoundedRect x={0} y={0} width={g.width} height={g.height} r={g.radius} color={glowColor}>
            <BlurMask blur={g.width * 0.07} style="normal" />
          </RoundedRect>
        </Group>
      )}
      <Group transform={transform} origin={center}>
        <CardView
          card={card}
          width={L.cardW}
          fonts={fonts}
          faceImage={faceImage}
          backImage={backImage}
          holoStrength={holoStrength}
          tilt={tilt}
          clock={clock}
          frontVisible={frontVisible}
          isNew={isNew}
        />
      </Group>
    </>
  );
}
