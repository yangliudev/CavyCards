import { Canvas, Circle, Group, Oval, Path, Rect, RoundedRect, Skia } from '@shopify/react-native-skia';
import { useMemo } from 'react';

import { seededRandom } from '@/game/random';

/** Where guinea pigs can stand: the floor below the back of the pen. */
export function floorTop(h: number): number {
  return h * 0.2;
}

const COLORS = {
  bedding: '#f3dfb6',
  wall: '#ead0a2',
  hay: '#d9b56a',
  wood: '#dba46b',
  roof: '#b9743f',
  door: '#6e4a33',
  bottle: '#cfe8f5',
  bottleCap: '#9ec6dc',
  bowl: '#e9a07e',
  bowlRim: '#d0805e',
  carrot: '#f28c3a',
  leaf: '#7cbf6a',
} as const;

/**
 * The pen the herd lives in: bedding, a hidey house, a water bottle, a food
 * bowl and a hay pile. Drawn once; the guinea pigs move over it.
 */
export function Pen({ w, h }: { w: number; h: number }) {
  const hay = useMemo(() => {
    const rand = seededRandom(9);
    const b = Skia.PathBuilder.Make();
    for (let i = 0; i < 70; i++) {
      const x = rand() * w;
      const y = floorTop(h) + rand() * (h - floorTop(h));
      const angle = rand() * Math.PI;
      const len = 6 + rand() * 8;
      b.moveTo(x, y);
      b.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    }
    return b.build();
  }, [w, h]);

  const house = { x: w * 0.05, y: h * 0.07, w: w * 0.3, h: h * 0.17 };
  const roof = Skia.PathBuilder.Make()
    .moveTo(house.x - house.w * 0.08, house.y + 2)
    .lineTo(house.x + house.w / 2, house.y - house.h * 0.55)
    .lineTo(house.x + house.w * 1.08, house.y + 2)
    .close()
    .build();

  return (
    <Canvas style={{ width: w, height: h }}>
      <RoundedRect x={0} y={0} width={w} height={h} r={24} color={COLORS.bedding} />
      <Group clip={Skia.RRectXY(Skia.XYWHRect(0, 0, w, h), 24, 24)}>
        <Rect x={0} y={0} width={w} height={floorTop(h)} color={COLORS.wall} />
        <Path path={hay} color={COLORS.hay} style="stroke" strokeWidth={1.6} strokeCap="round" opacity={0.6} />
      </Group>

      {/* Hidey house */}
      <RoundedRect x={house.x} y={house.y} width={house.w} height={house.h} r={6} color={COLORS.wood} />
      <Path path={roof} color={COLORS.roof} />
      <RoundedRect
        x={house.x + house.w * 0.32}
        y={house.y + house.h * 0.35}
        width={house.w * 0.36}
        height={house.h * 0.65}
        r={house.w * 0.18}
        color={COLORS.door}
      />

      {/* Water bottle */}
      <RoundedRect x={w * 0.82} y={h * 0.02} width={w * 0.07} height={h * 0.15} r={w * 0.03} color={COLORS.bottle} />
      <Rect x={w * 0.845} y={h * 0.17} width={w * 0.02} height={h * 0.05} color={COLORS.bottleCap} />

      {/* Food bowl with veggies */}
      <Oval x={w * 0.05} y={h * 0.86} width={w * 0.22} height={h * 0.09} color={COLORS.bowlRim} />
      <Oval x={w * 0.06} y={h * 0.855} width={w * 0.2} height={h * 0.07} color={COLORS.bowl} />
      <Circle cx={w * 0.12} cy={h * 0.875} r={w * 0.018} color={COLORS.leaf} />
      <Circle cx={w * 0.17} cy={h * 0.87} r={w * 0.016} color={COLORS.carrot} />
      <Circle cx={w * 0.21} cy={h * 0.878} r={w * 0.015} color={COLORS.leaf} />

      {/* Hay pile */}
      <Oval x={w * 0.7} y={h * 0.84} width={w * 0.26} height={h * 0.12} color={COLORS.hay} />
      <Oval x={w * 0.74} y={h * 0.8} width={w * 0.17} height={h * 0.1} color={COLORS.hay} />
    </Canvas>
  );
}
