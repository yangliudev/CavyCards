import { Circle, DiscretePathEffect, Group, Oval, Path, Rect, RoundedRect } from '@shopify/react-native-skia';
import { useMemo, type ReactNode } from 'react';

import { seededRandom } from '@/game/random';

import type { ItemKind } from './types';

/*
 * Items for the pen, drawn from simple shapes in the same 200 × 140 design box
 * as a guinea pig, standing on the same ground line, so a card and the pen
 * can place either the same way. `width` scales it.
 */

const OUTLINE = '#5a3b2e';

/** A plain heaped bowl: the same outline for every item not found yet, so it gives nothing away. */
export const ITEM_SILHOUETTE =
  'M42 92 L158 92 C154 112 138 124 100 124 C62 124 46 112 42 92 Z M58 93 C60 70 80 56 100 56 C120 56 140 70 142 93 Z';
const SHADOW = 'rgba(90,60,40,0.16)';

interface ItemArtProps {
  item: ItemKind;
  x: number;
  y: number;
  /** Rendered width in canvas units; height is width × 0.7. */
  width: number;
}

export function ItemArt({ item, x, y, width }: ItemArtProps) {
  const scale = width / 200;
  return <Group transform={[{ translateX: x }, { translateY: y }, { scale }]}>{DRAW[item]()}</Group>;
}

function Outline({ path, width = 2.2 }: { path: string; width?: number }) {
  return <Path path={path} color={OUTLINE} style="stroke" strokeWidth={width} strokeJoin="round" strokeCap="round" />;
}

const Shadow = ({ x = 26, w = 148 }: { x?: number; w?: number }) => (
  <Oval x={x} y={118} width={w} height={14} color={SHADOW} />
);

const HAY_MOUND = 'M28 124 C30 96 60 72 100 72 C140 72 170 96 172 124 Z';
const HAY_STRANDS =
  'M50 110 C62 96 76 92 90 94 M74 118 C88 100 108 96 124 104 M112 92 C128 86 146 94 154 108 M60 98 C70 86 84 82 98 84 M120 116 C132 106 146 108 158 116 M88 108 C96 102 106 102 112 108';
const BOWL = 'M42 92 L158 92 C154 112 138 124 100 124 C62 124 46 112 42 92 Z';
const CARROT = 'M52 98 C72 86 128 92 162 112 C128 120 72 118 52 108 Z';
const CARROT_LINES = 'M80 96 L84 102 M104 100 L107 106 M126 104 L128 110';
const LEAF = 'M0 0 C-10 -8 -26 -10 -34 -4 C-24 2 -10 4 0 0 Z';
const DANDELION_LEAF = 'M0 0 L-8 -10 L-4 -14 L-14 -24 L-8 -28 L-18 -42 L-6 -36 L-6 -46 L2 -34 L6 -40 L6 -24 L10 -26 L6 -10 Z';
const TUNNEL = 'M36 70 L150 62 C168 62 176 88 176 100 C176 112 168 124 150 124 L36 124 Z';
/** The tunnel's stripes, filled bands clipped to it rather than thick strokes, which some GPUs draw badly when small. */
const TUNNEL_STRIPES =
  'M59.5 56 C53.5 80 53.5 108 59.5 130 L68.5 130 C62.5 108 62.5 80 68.5 56 Z M89.5 56 C83.5 80 83.5 108 89.5 130 L98.5 130 C92.5 108 92.5 80 98.5 56 Z M119.5 56 C113.5 80 113.5 108 119.5 130 L128.5 130 C122.5 108 122.5 80 128.5 56 Z';
const HAMMOCK = 'M28 46 Q100 132 172 46 Q100 96 28 46 Z';

const DRAW: Record<ItemKind, () => ReactNode> = {
  hay: () => (
    <>
      <Shadow />
      <Path path={HAY_MOUND} color="#e8c871" />
      <Path path={HAY_STRANDS} color="#c79a45" style="stroke" strokeWidth={2} strokeCap="round" />
      <Path path={HAY_MOUND} color={OUTLINE} style="stroke" strokeWidth={2.2} strokeJoin="round">
        <DiscretePathEffect length={6} deviation={2.5} seed={4} />
      </Path>
    </>
  ),
  pellets: () => (
    <>
      <Shadow x={40} w={120} />
      <Path path={BOWL} color="#e9a07e" />
      <Outline path={BOWL} />
      <Oval x={40} y={82} width={120} height={20} color="#d0805e" />
      <Pellets />
      <Oval x={40} y={82} width={120} height={20} color={OUTLINE} style="stroke" strokeWidth={2.2} />
    </>
  ),
  carrots: () => (
    <>
      <Shadow x={40} w={130} />
      <Group transform={[{ translateX: 6 }, { translateY: -16 }, { rotate: -0.08 }]}>
        <Carrot />
      </Group>
      <Carrot />
    </>
  ),
  bottle: () => (
    <>
      <RoundedRect x={78} y={6} width={44} height={86} r={18} color="#dff1fa" />
      <Rect x={78} y={44} width={44} height={36} color="#a9d8f0" />
      <RoundedRect x={78} y={6} width={44} height={86} r={18} color={OUTLINE} style="stroke" strokeWidth={2.2} />
      <Rect x={86} y={90} width={28} height={12} color="#8fb7cc" />
      <Rect x={95} y={102} width={10} height={18} color="#b7bec4" />
      <Circle cx={100} cy={127} r={4} color="#a9d8f0" />
      <RoundedRect x={88} y={16} width={8} height={30} r={4} color="rgba(255,255,255,0.7)" />
    </>
  ),
  peaflakes: () => (
    <>
      <Shadow x={40} w={120} />
      <Oval x={36} y={98} width={128} height={26} color="#f0e3cf" />
      <Oval x={36} y={98} width={128} height={26} color={OUTLINE} style="stroke" strokeWidth={2.2} />
      <Flakes />
    </>
  ),
  dandelions: () => (
    <>
      <Shadow x={46} w={110} />
      {[
        [76, 124, -0.5],
        [94, 124, -0.15],
        [110, 124, 0.2],
        [124, 124, 0.55],
      ].map(([lx, ly, turn], i) => (
        <Group key={i} transform={[{ translateX: lx }, { translateY: ly }, { rotate: turn }, { scale: 1.3 }]}>
          <Path path={DANDELION_LEAF} color={i % 2 ? '#6fae5a' : '#82c06b'} />
        </Group>
      ))}
      <Path path="M90 124 C88 100 80 80 74 64 M108 124 C110 96 116 74 126 56" color="#6fae5a" style="stroke" strokeWidth={3} strokeCap="round" />
      <Flower cx={74} cy={58} />
      <Flower cx={126} cy={50} />
    </>
  ),
  willowBall: () => (
    <>
      <Shadow x={52} w={96} />
      <Circle cx={100} cy={82} r={40} color="#dcb47e" />
      <Path
        path="M64 66 C84 78 116 78 136 66 M62 92 C84 104 116 104 138 92 M80 46 C72 70 72 96 84 120 M120 46 C128 70 128 96 116 120 M100 42 C96 70 96 96 100 122"
        color="#a97c48"
        style="stroke"
        strokeWidth={3.4}
        strokeCap="round"
      />
      <Circle cx={100} cy={82} r={40} color={OUTLINE} style="stroke" strokeWidth={2.2} />
    </>
  ),
  hideyHouse: () => (
    <>
      <Shadow x={34} w={132} />
      <RoundedRect x={44} y={58} width={112} height={66} r={6} color="#dba46b" />
      <Path path="M34 62 L100 18 L166 62 Z" color="#b9743f" />
      <Outline path="M34 62 L100 18 L166 62 Z" />
      <RoundedRect x={44} y={58} width={112} height={66} r={6} color={OUTLINE} style="stroke" strokeWidth={2.2} />
      <Path path="M80 124 L80 96 C80 72 120 72 120 96 L120 124 Z" color="#6e4a33" />
      <Path path="M58 70 L58 84 M142 70 L142 84" color="#c48a52" style="stroke" strokeWidth={3} strokeCap="round" />
    </>
  ),
  tunnel: () => (
    <>
      <Shadow x={30} w={150} />
      <Path path={TUNNEL} color="#c9b6ef" />
      <Group clip={TUNNEL}>
        <Path path={TUNNEL_STRIPES} color="#f6c4dc" />
      </Group>
      <Outline path={TUNNEL} />
      <Oval x={18} y={68} width={40} height={56} color="#b49be3" />
      <Oval x={24} y={76} width={28} height={42} color="#5b4a6e" />
      <Oval x={18} y={68} width={40} height={56} color={OUTLINE} style="stroke" strokeWidth={2.2} />
    </>
  ),
  hammock: () => (
    <>
      <Path path="M28 46 L16 6 M28 46 L40 6 M172 46 L160 6 M172 46 L184 6" color="#a07a5a" style="stroke" strokeWidth={2.4} strokeCap="round" />
      <Path path={HAMMOCK} color="#9ccff0" />
      <Group clip={HAMMOCK}>
        {Array.from({ length: 7 }, (_, i) => (
          <Circle key={i} cx={42 + i * 20} cy={62 + (i % 2) * 12} r={5} color="#ffffff" opacity={0.8} />
        ))}
      </Group>
      <Outline path={HAMMOCK} />
      <Circle cx={28} cy={46} r={4} color="#a07a5a" />
      <Circle cx={172} cy={46} r={4} color="#a07a5a" />
    </>
  ),
};

function Pellets() {
  const dots = useMemo(() => {
    const rand = seededRandom(21);
    return Array.from({ length: 16 }, () => ({ x: 56 + rand() * 88, y: 84 + rand() * 12 }));
  }, []);
  return (
    <>
      {dots.map((d, i) => (
        <Oval key={i} x={d.x} y={d.y} width={10} height={6} color={i % 3 ? '#9caf5a' : '#b8a35a'} />
      ))}
    </>
  );
}

function Flakes() {
  const flakes = useMemo(() => {
    const rand = seededRandom(33);
    return Array.from({ length: 22 }, () => ({
      x: 50 + rand() * 96,
      y: 82 + rand() * 26 - Math.abs(rand() - 0.5) * 30,
      turn: rand() * Math.PI,
    }));
  }, []);
  return (
    <>
      {flakes.map((f, i) => (
        <Group key={i} transform={[{ translateX: f.x }, { translateY: f.y }, { rotate: f.turn }]}>
          <Oval x={-7} y={-4} width={14} height={8} color={i % 2 ? '#8cc463' : '#a6d77a'} />
        </Group>
      ))}
    </>
  );
}

function Carrot() {
  return (
    <>
      {[-0.5, 0, 0.5].map((turn, i) => (
        <Group key={i} transform={[{ translateX: 54 }, { translateY: 103 }, { rotate: turn }]}>
          <Path path={LEAF} color="#7cbf6a" />
        </Group>
      ))}
      <Path path={CARROT} color="#f28c3a" />
      <Path path={CARROT_LINES} color="#c8641c" style="stroke" strokeWidth={2} strokeCap="round" />
      <Outline path={CARROT} />
    </>
  );
}

function Flower({ cx, cy }: { cx: number; cy: number }) {
  return (
    <>
      <Circle cx={cx} cy={cy} r={14} color="#ffd43b">
        <DiscretePathEffect length={4} deviation={3} seed={cx} />
      </Circle>
      <Circle cx={cx} cy={cy} r={6} color="#f5b700" />
    </>
  );
}
