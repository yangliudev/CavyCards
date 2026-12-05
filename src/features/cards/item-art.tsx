import { Circle, DiscretePathEffect, Group, Oval, Path, Rect, RoundedRect, Skia } from '@shopify/react-native-skia';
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
const BOX_FLAPS = 'M46 58 L28 40 L84 40 L100 58 Z M100 58 L116 40 L172 40 L154 58 Z';
const DOORWAY = 'M78 124 L78 102 C78 82 122 82 122 102 L122 124 Z';
const PAPER_CREASES = 'M64 92 L76 100 L70 112 M84 82 L90 94 L102 96 M120 98 L130 108 L126 118 M136 96 L142 104';
const CUCUMBER = 'M34 112 C40 92 104 84 128 92 C140 96 140 110 128 114 C104 122 46 124 34 112 Z';
const FLEECE = 'M22 114 C40 100 160 100 178 114 L178 122 C160 134 40 134 22 122 Z';
const FLEECE_FOLD = 'M150 104 C160 104 170 108 178 114 L178 122 C168 118 156 116 146 116 Z';
const CASTLE =
  'M34 124 L34 38 L42 38 L42 30 L50 30 L50 38 L56 38 L56 30 L64 30 L64 60 L76 60 L76 52 L84 52 L84 60 L96 60 L96 52 L104 52 L104 60 L116 60 L116 52 L124 52 L124 60 L136 60 L136 30 L144 30 L144 38 L150 38 L150 30 L158 30 L158 38 L166 38 L166 124 Z';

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
  box: () => (
    <>
      <Shadow x={36} w={128} />
      <Path path={BOX_FLAPS} color="#c8955a" />
      <Outline path={BOX_FLAPS} />
      <RoundedRect x={46} y={58} width={108} height={66} r={4} color="#d9ab6e" />
      <Rect x={95} y={58} width={10} height={22} color="#ecd09b" />
      <RoundedRect x={46} y={58} width={108} height={66} r={4} color={OUTLINE} style="stroke" strokeWidth={2.2} />
      <Path path={DOORWAY} color="#7a5236" />
      <Outline path={DOORWAY} width={1.8} />
    </>
  ),
  paperBall: () => (
    <>
      <Shadow x={46} w={110} />
      {[
        [80, 98, 28],
        [130, 106, 20],
      ].map(([cx, cy, r], i) => (
        <Group key={i}>
          <Circle cx={cx} cy={cy} r={r} color="#f8f3ea" />
          <Circle cx={cx} cy={cy} r={r} color={OUTLINE} style="stroke" strokeWidth={2.2}>
            <DiscretePathEffect length={7} deviation={2.6} seed={9 + i} />
          </Circle>
        </Group>
      ))}
      <Path path={PAPER_CREASES} color="#c9bca8" style="stroke" strokeWidth={1.8} strokeCap="round" strokeJoin="round" />
    </>
  ),
  chewSticks: () => (
    <>
      <Shadow x={34} w={132} />
      {[-0.12, 0.02, 0.14].map((turn, i) => (
        <Group key={i} transform={[{ translateX: 100 }, { translateY: 108 - i * 9 }, { rotate: turn }]}>
          <RoundedRect x={-62} y={-6} width={124} height={12} r={6} color={i % 2 ? '#9a6d45' : '#ad7f54'} />
          <Circle cx={-58} cy={0} r={5} color="#e6caa0" />
          <RoundedRect x={-62} y={-6} width={124} height={12} r={6} color={OUTLINE} style="stroke" strokeWidth={1.8} />
        </Group>
      ))}
      <RoundedRect x={92} y={78} width={14} height={40} r={4} color="#e3bf6e" />
      <Path path="M92 88 L106 92 M92 100 L106 104" color="#c79a45" style="stroke" strokeWidth={1.6} />
    </>
  ),
  cucumber: () => (
    <>
      <Shadow x={30} w={150} />
      <Path path={CUCUMBER} color="#5f9e4a" />
      <Path path="M50 104 L58 104 M72 100 L80 100 M94 98 L102 98 M114 100 L120 100" color="#8cc46e" style="stroke" strokeWidth={2.4} strokeCap="round" />
      <Outline path={CUCUMBER} />
      {[
        [140, 110],
        [160, 116],
        [150, 94],
      ].map(([cx, cy], i) => (
        <Group key={i}>
          <Circle cx={cx} cy={cy} r={15} color="#6aa752" />
          <Circle cx={cx} cy={cy} r={12} color="#d6eeae" />
          <Circle cx={cx - 4} cy={cy - 2} r={1.6} color="#a9cf83" />
          <Circle cx={cx + 4} cy={cy - 2} r={1.6} color="#a9cf83" />
          <Circle cx={cx} cy={cy + 4} r={1.6} color="#a9cf83" />
          <Circle cx={cx} cy={cy} r={15} color={OUTLINE} style="stroke" strokeWidth={2} />
        </Group>
      ))}
    </>
  ),
  hayRack: () => (
    <>
      <Shadow x={34} w={132} />
      <Rect x={46} y={60} width={8} height={64} color="#a86f3c" />
      <Rect x={146} y={60} width={8} height={64} color="#a86f3c" />
      <RoundedRect x={42} y={58} width={116} height={56} r={4} color="#d29a60" />
      <Path path={HAY_MOUND} color="#e8c871" transform={[{ translateX: 18 }, { translateY: -6 }, { scale: 0.82 }]} />
      <Path
        path="M58 58 C64 46 74 42 84 44 M92 56 C100 44 112 40 124 46 M118 58 C126 50 136 50 142 56"
        color="#c79a45"
        style="stroke"
        strokeWidth={2}
        strokeCap="round"
      />
      {[54, 72, 90, 108, 126, 144].map((bx) => (
        <Rect key={bx} x={bx - 3} y={58} width={6} height={56} color="#a86f3c" />
      ))}
      <RoundedRect x={42} y={58} width={116} height={56} r={4} color={OUTLINE} style="stroke" strokeWidth={2.2} />
      <Rect x={42} y={104} width={116} height={10} color="#b97f47" />
    </>
  ),
  bridge: () => <Bridge />,
  fleece: () => (
    <>
      <Path path={FLEECE} color="#f6b9c9" />
      <Group clip={FLEECE}>
        {Array.from({ length: 12 }, (_, i) => (
          <Circle key={i} cx={34 + (i % 6) * 26 + (i > 5 ? 13 : 0)} cy={i > 5 ? 120 : 110} r={3.4} color="#ffffff" opacity={0.85} />
        ))}
      </Group>
      <Path path={FLEECE_FOLD} color="#e79fb3" />
      <Outline path={FLEECE} />
      <Outline path={FLEECE_FOLD} width={1.8} />
    </>
  ),
  cuddleCup: () => (
    <>
      <Shadow x={30} w={140} />
      <Oval x={28} y={74} width={144} height={54} color="#9f8bd9" />
      <Oval x={46} y={80} width={108} height={30} color="#eee6fd" />
      <Group clip={Skia.RRectXY(Skia.XYWHRect(46, 80, 108, 30), 54, 15)}>
        {Array.from({ length: 6 }, (_, i) => (
          <Circle key={i} cx={58 + i * 17} cy={96 + (i % 2) * 6} r={3} color="#c9b9f2" />
        ))}
      </Group>
      <Oval x={46} y={80} width={108} height={30} color={OUTLINE} style="stroke" strokeWidth={1.8} />
      <Oval x={28} y={74} width={144} height={54} color={OUTLINE} style="stroke" strokeWidth={2.2} />
    </>
  ),
  herbs: () => <Herbs />,
  castle: () => (
    <>
      <Shadow x={26} w={150} />
      <Path path={CASTLE} color="#d9ab6e" />
      <Rect x={34} y={38} width={30} height={86} color="#cc9a5c" />
      <Rect x={136} y={38} width={30} height={86} color="#cc9a5c" />
      <Outline path={CASTLE} />
      <Path path="M64 60 L64 124 M136 60 L136 124" color={OUTLINE} style="stroke" strokeWidth={1.6} opacity={0.6} />
      <Path path={DOORWAY} color="#7a5236" />
      <Outline path={DOORWAY} width={1.8} />
      <Path path="M49 62 L49 78 M151 62 L151 78" color="#7a5236" style="stroke" strokeWidth={5} strokeCap="round" />
      <Path path="M151 30 L151 6" color={OUTLINE} style="stroke" strokeWidth={2.2} strokeCap="round" />
      <Path path="M151 6 L172 12 L151 18 Z" color="#f28fb0" />
    </>
  ),
};

/** A slatted wooden bridge arching over the floor, seen from the side. */
function Bridge() {
  const slats = useMemo(
    () =>
      Array.from({ length: 11 }, (_, i) => {
        const t = i / 10;
        const angle = Math.cos(Math.PI * t) * -0.95;
        return { x: 30 + 140 * t, y: 116 - 58 * Math.sin(Math.PI * t), angle };
      }),
    [],
  );
  return (
    <>
      <Shadow x={24} w={152} />
      <Path path="M30 116 Q100 0 170 116" color="#8a6a4a" style="stroke" strokeWidth={2} opacity={0.7} />
      {slats.map((slat, i) => (
        <Group key={i} transform={[{ translateX: slat.x }, { translateY: slat.y }, { rotate: slat.angle }]}>
          <RoundedRect x={-7} y={-6} width={14} height={20} r={3} color={i % 2 ? '#b98451' : '#cf9a62'} />
          <RoundedRect x={-7} y={-6} width={14} height={20} r={3} color={OUTLINE} style="stroke" strokeWidth={1.6} />
        </Group>
      ))}
    </>
  );
}

/** A wooden planter of fresh herbs: parsley, mint and coriander. */
function Herbs() {
  const leaves = useMemo(() => {
    const rand = seededRandom(41);
    return Array.from({ length: 30 }, (_, i) => ({
      x: 52 + rand() * 96,
      y: 56 + rand() * 38,
      r: 7 + rand() * 6,
      color: ['#5fa64a', '#7cc263', '#4f8f3e'][i % 3],
    }));
  }, []);
  return (
    <>
      <Shadow x={34} w={132} />
      <Path path="M70 96 L66 70 M100 96 L100 60 M130 96 L136 68" color="#4f8f3e" style="stroke" strokeWidth={2.4} strokeCap="round" />
      {leaves.map((leaf, i) => (
        <Circle key={i} cx={leaf.x} cy={leaf.y} r={leaf.r} color={leaf.color}>
          <DiscretePathEffect length={4} deviation={2} seed={i} />
        </Circle>
      ))}
      <RoundedRect x={40} y={92} width={120} height={32} r={4} color="#b98451" />
      <Path path="M40 103 L160 103 M40 114 L160 114" color="#9a6b3f" style="stroke" strokeWidth={1.6} />
      <RoundedRect x={40} y={92} width={120} height={32} r={4} color={OUTLINE} style="stroke" strokeWidth={2.2} />
    </>
  );
}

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
