/// <reference types="node" />
// Loaded first, so the scene graph's import cycle finds it complete.
import '@shopify/react-native-skia/lib/commonjs/sksg/Recorder/Player';
import { BlurMask, Circle, Group, Oval, Path, Rect, RoundedRect } from '@shopify/react-native-skia';
import { drawOffscreen, makeOffscreenSurface } from '@shopify/react-native-skia/lib/commonjs/headless';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ReactElement } from 'react';

import { PIG_BODY, PIG_DESIGN_WIDTH, PIG_EAR, PigArt } from '@/features/cards/pig-art';
import { pigIn } from '@/game/card-set';
import { GAME_RULES } from '@/game/rules';

/*
 * The app's icons and splash, drawn from the game's own art: a guinea pig
 * from set 1 in front of a gold-framed card. Writes PNGs into assets/images.
 * Run with `npm run make-art` after changing the art.
 *
 * Android masks adaptive icons to shapes that keep only the middle of the
 * 108 dp layer, a circle 66 dp across, so the foreground keeps its drawing
 * inside that circle.
 */

const OUT = join(__dirname, '..', '..', 'assets', 'images');
/** The guinea pig on the icon: Cookie, a black-and-white Dutch, reads clearly at launcher size. */
const ICON_PIG = 'cookie';

const BG_INNER = '#f6b994';
const BG_OUTER = '#c0603f';
// Solid colors and blurred shapes only: gradients' color arrays don't cross
// from the test into CanvasKit, which was loaded outside it.
const GOLD = '#d9ae55';
const GOLD_SHINE = '#f7e3a1';
const ART_SKY = '#fdebd9';
const ART_GROUND = '#cfecd8';
const CARD_FILL = '#fff7ec';
const CARD_LINE = '#b8862f';

/** A four-pointed sparkle, centered on (cx, cy). */
function sparkle(cx: number, cy: number, r: number): string {
  const k = r * 0.22;
  return `M${cx} ${cy - r} Q${cx + k} ${cy - k} ${cx + r} ${cy} Q${cx + k} ${cy + k} ${cx} ${cy + r} Q${cx - k} ${cy + k} ${cx - r} ${cy} Q${cx - k} ${cy - k} ${cx} ${cy - r} Z`;
}

/** The emblem (card, guinea pig, sparkles) in a 1000 × 1000 box, centered on it. */
function Emblem() {
  const pig = pigIn(GAME_RULES.set, ICON_PIG);
  if (!pig) throw new Error(`No guinea pig ${ICON_PIG}`);
  const cardW = 400;
  const cardH = cardW * 1.4;
  const pigW = 700;
  return (
    <Group>
      <Group transform={[{ translateX: 500 }, { translateY: 420 }, { rotate: -0.14 }]}>
        <RoundedRect x={-cardW / 2 + 10} y={-cardH / 2 + 18} width={cardW} height={cardH} r={36} color="rgba(74,49,40,0.22)" />
        <RoundedRect x={-cardW / 2} y={-cardH / 2} width={cardW} height={cardH} r={36} color={GOLD} />
        <RoundedRect
          x={-cardW / 2 + 8}
          y={-cardH / 2 + 8}
          width={cardW - 16}
          height={cardH - 16}
          r={30}
          color={GOLD_SHINE}
          style="stroke"
          strokeWidth={5}
          opacity={0.8}
        />
        <RoundedRect x={-cardW / 2 + 24} y={-cardH / 2 + 24} width={cardW - 48} height={cardH - 48} r={22} color={CARD_FILL} />
        <Group clip={{ x: -cardW / 2 + 44, y: -cardH / 2 + 44, width: cardW - 88, height: cardH * 0.56 }}>
          <Rect x={-cardW / 2 + 44} y={-cardH / 2 + 44} width={cardW - 88} height={cardH * 0.56} color={ART_SKY} />
          <Circle cx={cardW * 0.22} cy={-cardH / 2 + 120} r={44} color="rgba(255,255,255,0.6)" />
          <Oval x={-cardW * 0.7} y={-cardH / 2 + 44 + cardH * 0.4} width={cardW * 1.4} height={cardH * 0.4} color={ART_GROUND} />
        </Group>
        <RoundedRect
          x={-cardW / 2 + 44}
          y={-cardH / 2 + 44}
          width={cardW - 88}
          height={cardH * 0.56}
          r={16}
          color={CARD_LINE}
          style="stroke"
          strokeWidth={4}
        />
        {/* The name plate's lines, as on a card. */}
        <RoundedRect x={-cardW / 2 + 60} y={cardH * 0.16} width={cardW * 0.5} height={26} r={13} color="#ecd9c2" />
        <RoundedRect x={-cardW / 2 + 60} y={cardH * 0.16 + 46} width={cardW * 0.34} height={20} r={10} color="#f3e6d6" />
      </Group>
      <PigArt look={pig.look} x={500 - pigW / 2 + 10} y={430} width={pigW} />
      <Path path={sparkle(800, 210, 58)} color="#fff6d6" />
      <Path path={sparkle(870, 330, 30)} color="#fff6d6" />
      <Path path={sparkle(190, 260, 36)} color="#fff6d6" />
    </Group>
  );
}

/** A guinea pig's outline, all white, with its eye cut out: for monochrome and notification icons. */
function Silhouette() {
  const scale = 1000 / PIG_DESIGN_WIDTH;
  return (
    <Group transform={[{ translateY: 150 }, { scale }]}>
      <Path path={PIG_BODY} color="white" />
      <Path path={PIG_EAR} color="white" />
      <Path path={PIG_EAR} color="black" style="stroke" strokeWidth={5} blendMode="clear" />
      <Circle cx={166} cy={62} r={8} color="black" blendMode="clear" />
    </Group>
  );
}

function Background() {
  return (
    <>
      <Rect x={0} y={0} width={1000} height={1000} color={BG_OUTER} />
      <Circle cx={500} cy={420} r={380} color={BG_INNER}>
        <BlurMask blur={160} style="normal" />
      </Circle>
    </>
  );
}

/** `content`, drawn in a 1000 box, scaled by `scale` about the middle, into a `size` square PNG. */
async function save(file: string, size: number, content: ReactElement, scale = 1) {
  const surface = makeOffscreenSurface(size, size);
  const k = size / 1000;
  const image = await drawOffscreen(
    surface,
    <Group transform={[{ scale: k }, { translateX: 500 }, { translateY: 500 }, { scale }, { translateX: -500 }, { translateY: -500 }]}>
      {content}
    </Group>,
  );
  writeFileSync(join(OUT, file), image.encodeToBytes());
}

it('draws the app icons and splash', async () => {
  // The legacy and store icon: full bleed, the emblem large.
  const full = (
    <>
      <Background />
      <Group transform={[{ translateX: 500 }, { translateY: 500 }, { scale: 0.92 }, { translateX: -500 }, { translateY: -500 }]}>
        <Emblem />
      </Group>
    </>
  );
  await save('icon.png', 1024, full);
  // Google Play's store icon, uploaded in the Play Console rather than built into the app.
  await save('../../docs/store/icon-512.png', 512, full);
  // Adaptive icon layers: the foreground kept inside the 66 dp circle of the 108 dp layer.
  await save('android-icon-background.png', 1024, <Background />);
  await save('android-icon-foreground.png', 1024, <Emblem />, 0.62);
  await save('android-icon-monochrome.png', 1024, <Silhouette />, 0.56);
  // Android 12+ shows the splash image in a circle, like an adaptive icon.
  await save('splash-icon.png', 1024, <Emblem />, 0.62);
  // The notification icon: white on transparent, as Android expects.
  await save('notification-icon.png', 96, <Silhouette />, 0.86);
});
