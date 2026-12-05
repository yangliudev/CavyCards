import {
  Circle,
  Group,
  LinearGradient,
  matchFont,
  Oval,
  Path,
  Rect,
  RoundedRect,
  Skia,
  Text,
  vec,
  type SkFont,
} from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { Platform } from 'react-native';

import { seededRandom } from '@/game/random';

import { shade } from './color';
import { ItemArt } from './item-art';
import { PIG_BODY, PIG_DESIGN_WIDTH, PIG_EAR, PigArt } from './pig-art';
import type { CardDef } from './types';

/** Card aspect ratio (height / width), close to a standard trading card. */
export const CARD_ASPECT = 1.4;

export interface CardFonts {
  name: SkFont;
  small: SkFont;
  tiny: SkFont;
  brand: SkFont;
  /** Labels drawn over a card, like the NEW tag. */
  badge: SkFont;
}

const FONT_FAMILY = Platform.select({ ios: 'Helvetica Neue', default: 'sans-serif' });

/** System fonts sized for a card of the given width. Placeholder until art direction picks a typeface. */
export function useCardFonts(width: number): CardFonts {
  return useMemo(
    () => ({
      name: matchFont({ fontFamily: FONT_FAMILY, fontSize: width * 0.078, fontWeight: 'bold' }),
      small: matchFont({ fontFamily: FONT_FAMILY, fontSize: width * 0.048, fontWeight: 'normal' }),
      tiny: matchFont({ fontFamily: FONT_FAMILY, fontSize: width * 0.04, fontWeight: 'normal' }),
      brand: matchFont({ fontFamily: FONT_FAMILY, fontSize: width * 0.072, fontWeight: 'bold' }),
      badge: matchFont({ fontFamily: FONT_FAMILY, fontSize: width * 0.05, fontWeight: 'bold' }),
    }),
    [width],
  );
}

/** A card's number within its set, as printed on it: "No. 012". */
export function formatCardNumber(n: number): string {
  return `No. ${String(n).padStart(3, '0')}`;
}

/** How a card is laid out: art in a window under a frame, or art filling the card. */
export type CardLayout = 'classic' | 'fullArt';

export function layoutOf(card: CardDef): CardLayout {
  return card.finish === 'fullArt' ? 'fullArt' : 'classic';
}

/** How strongly a card's holo foil shows, 0 for none. Full-art cards shimmer more softly than holos. */
export function foilStrength(card: CardDef): number {
  if (card.finish === 'holo') return 1;
  if (card.finish === 'fullArt') return 0.45;
  return 0;
}

/** Geometry shared by the face, the gold sheen and the holo overlay. */
export function cardGeometry(width: number, layout: CardLayout = 'classic') {
  const height = width * CARD_ASPECT;
  const radius = width * 0.06;
  if (layout === 'fullArt') {
    // The art fills the card inside a thin border; the name sits on a plate over it.
    const pad = width * 0.03;
    return {
      width,
      height,
      radius,
      pad,
      artX: pad,
      artY: pad,
      artW: width - pad * 2,
      artH: height - pad * 2,
      artRadius: radius * 0.7,
    };
  }
  const pad = width * 0.05;
  const artW = width - pad * 2;
  const artH = artW;
  return { width, height, radius, pad, artX: pad, artY: pad, artW, artH, artRadius: radius * 0.55 };
}

const FRAME = {
  plain: { fill: '#fff7ec', line: '#ecd9c2' },
  goldFrame: { fill: '#e9c46a', line: '#b8862f' },
  holo: { fill: '#f6f1ff', line: '#d9cff0' },
  fullArt: { fill: '#fdf6ff', line: '#ffffff' },
} as const;

const GOLD = ['#c99a3e', '#f7e3a1', '#d4a548', '#f2d98a', '#b8862f'];
/** A pastel rainbow border for full-art cards. */
const PEARL = ['#ffd1e8', '#fff3b0', '#c9f5d9', '#c8e6ff', '#e3d1ff'];

const TEXT = { name: '#4a3128', subtitle: '#8a6f5c', number: '#a48b78' } as const;
const PIPS = { low: '#e58f8f', high: '#d99a2b' } as const;

/** The static front of a card: frame, art window with the pig or item, name plate. */
export function CardFace({ card, width, fonts }: { card: CardDef; width: number; fonts: CardFonts }) {
  const layout = layoutOf(card);
  const g = cardGeometry(width, layout);
  const frame = FRAME[card.finish];
  const [bgTop, bgBottom] = card.background;
  const fullArt = layout === 'fullArt';
  // The scene (sky, ground, pig) is laid out in a square at the top of the art.
  const sceneH = fullArt ? g.artW : g.artH;
  const pigW = g.artW * 0.84;
  const border = card.finish === 'goldFrame' ? GOLD : card.finish === 'fullArt' ? PEARL : null;

  return (
    <Group>
      <RoundedRect x={0} y={0} width={g.width} height={g.height} r={g.radius} color={frame.fill}>
        {border && <LinearGradient start={vec(0, 0)} end={vec(g.width, g.height)} colors={border} />}
      </RoundedRect>
      {!fullArt && (
        <RoundedRect
          x={width * 0.018}
          y={width * 0.018}
          width={g.width - width * 0.036}
          height={g.height - width * 0.036}
          r={g.radius * 0.8}
          color={frame.line}
          style="stroke"
          strokeWidth={1.5}
        />
      )}

      <Group clip={Skia.RRectXY(Skia.XYWHRect(g.artX, g.artY, g.artW, g.artH), g.artRadius, g.artRadius)}>
        <Rect x={g.artX} y={g.artY} width={g.artW} height={g.artH}>
          <LinearGradient start={vec(0, g.artY)} end={vec(0, g.artY + g.artH)} colors={[bgTop, bgBottom]} />
        </Rect>
        <Circle cx={g.artX + g.artW * 0.8} cy={g.artY + sceneH * 0.2} r={g.artW * 0.15} color="rgba(255,255,255,0.45)" />
        {fullArt && <Bokeh card={card} x={g.artX} y={g.artY} w={g.artW} h={sceneH * 0.62} />}
        <Oval
          x={g.artX - g.artW * 0.2}
          y={g.artY + sceneH * 0.74}
          width={g.artW * 1.4}
          height={fullArt ? g.artH : sceneH * 0.6}
          color={shade(bgBottom, 0.08)}
        />
        {card.kind === 'pig' ? (
          <PigArt
            look={card.look}
            x={g.artX + (g.artW - pigW) / 2}
            y={g.artY + sceneH * 0.86 - pigW * 0.61}
            width={pigW}
          />
        ) : (
          <ItemArt
            item={card.item}
            x={g.artX + (g.artW - pigW) / 2}
            y={g.artY + sceneH * 0.86 - pigW * 0.61}
            width={pigW}
          />
        )}
      </Group>
      <RoundedRect
        x={g.artX}
        y={g.artY}
        width={g.artW}
        height={g.artH}
        r={g.artRadius}
        color={frame.line}
        style="stroke"
        strokeWidth={1.5}
      />

      {fullArt ? <FullArtText card={card} width={width} fonts={fonts} /> : <ClassicText card={card} width={width} fonts={fonts} />}
    </Group>
  );
}

/** Soft light spots in the sky of a full-art card, placed from its number so a card always looks the same. */
function Bokeh({ card, x, y, w, h }: { card: CardDef; x: number; y: number; w: number; h: number }) {
  const rand = seededRandom(card.number * 31 + 7);
  return (
    <>
      {Array.from({ length: 9 }, (_, i) => (
        <Circle
          key={i}
          cx={x + w * (0.05 + 0.9 * rand())}
          cy={y + h * (0.08 + 0.85 * rand())}
          r={w * (0.015 + 0.035 * rand())}
          color="rgba(255,255,255,0.4)"
        />
      ))}
    </>
  );
}

function Pips({ card, right, baseline, width }: { card: CardDef; right: number; baseline: number; width: number }) {
  const r = width * 0.018;
  return (
    <>
      {Array.from({ length: card.rarity }, (_, i) => (
        <Circle
          key={i}
          cx={right - r - i * r * 2.8}
          cy={baseline - r * 1.1}
          r={r}
          color={card.rarity >= 3 ? PIPS.high : PIPS.low}
        />
      ))}
    </>
  );
}

/** Name and subtitle under the art window; number and rarity pips along the bottom. */
function ClassicText({ card, width, fonts }: { card: CardDef; width: number; fonts: CardFonts }) {
  const g = cardGeometry(width);
  const x = g.pad + width * 0.01;
  const nameY = g.artY + g.artH + width * 0.115;
  const bottomY = g.height - g.pad * 0.95;
  return (
    <>
      <Text x={x} y={nameY} text={card.name} font={fonts.name} color={TEXT.name} />
      <Text x={x} y={nameY + width * 0.072} text={card.subtitle} font={fonts.small} color={TEXT.subtitle} />
      <Text x={x} y={bottomY} text={formatCardNumber(card.number)} font={fonts.tiny} color={TEXT.number} />
      <Pips card={card} right={g.width - g.pad} baseline={bottomY} width={width} />
    </>
  );
}

/** Everything on a translucent plate over the bottom of the art. */
function FullArtText({ card, width, fonts }: { card: CardDef; width: number; fonts: CardFonts }) {
  const g = cardGeometry(width, 'fullArt');
  const h = width * 0.27;
  const plate = { x: g.artX + width * 0.04, y: g.height - g.pad - h - width * 0.04, w: g.artW - width * 0.08, h };
  const x = plate.x + width * 0.04;
  const nameY = plate.y + width * 0.1;
  const bottomY = plate.y + plate.h - width * 0.035;
  return (
    <>
      <RoundedRect x={plate.x} y={plate.y} width={plate.w} height={plate.h} r={width * 0.04} color="rgba(255,255,255,0.84)" />
      <Text x={x} y={nameY} text={card.name} font={fonts.name} color={TEXT.name} />
      <Text x={x} y={nameY + width * 0.065} text={card.subtitle} font={fonts.small} color={TEXT.subtitle} />
      <Text x={x} y={bottomY} text={formatCardNumber(card.number)} font={fonts.tiny} color={TEXT.number} />
      <Pips card={card} right={plate.x + plate.w - width * 0.035} baseline={bottomY} width={width} />
    </>
  );
}

const BACK = { fill: '#e8a07e', dots: '#eeb193', cream: '#fff3e4' };

/** The shared card back. Symmetric apart from the wordmark. */
export function CardBack({ width, fonts }: { width: number; fonts: CardFonts }) {
  const g = cardGeometry(width);
  const dots = useMemo(() => {
    const b = Skia.PathBuilder.Make();
    const step = width * 0.11;
    for (let y = step / 2; y < g.height; y += step) {
      for (let x = step / 2; x < g.width; x += step) {
        b.addCircle(x, y, width * 0.016);
      }
    }
    return b.build();
  }, [width, g.height, g.width]);

  const emblemR = width * 0.26;
  const cx = g.width / 2;
  const cy = g.height * 0.45;
  const pigW = emblemR * 1.45;
  const pigScale = pigW / PIG_DESIGN_WIDTH;
  const label = 'CAVY CARDS';
  const labelW = fonts.brand.measureText(label).width;

  return (
    <Group>
      <RoundedRect x={0} y={0} width={g.width} height={g.height} r={g.radius} color={BACK.fill} />
      <Group clip={Skia.RRectXY(Skia.XYWHRect(0, 0, g.width, g.height), g.radius, g.radius)}>
        <Path path={dots} color={BACK.dots} />
      </Group>
      <RoundedRect
        x={g.pad}
        y={g.pad}
        width={g.width - g.pad * 2}
        height={g.height - g.pad * 2}
        r={g.radius * 0.6}
        color={BACK.cream}
        style="stroke"
        strokeWidth={width * 0.014}
      />
      <Circle cx={cx} cy={cy} r={emblemR} color={BACK.cream} />
      <Group transform={[{ translateX: cx - pigW / 2 }, { translateY: cy - pigW * 0.36 }, { scale: pigScale }]}>
        <Path path={PIG_BODY} color={BACK.fill} />
        <Path path={PIG_EAR} color={BACK.fill} />
        <Circle cx={166} cy={62} r={7} color={BACK.cream} />
      </Group>
      <Text x={cx - labelW / 2} y={cy + emblemR + width * 0.16} text={label} font={fonts.brand} color={BACK.cream} />
    </Group>
  );
}
