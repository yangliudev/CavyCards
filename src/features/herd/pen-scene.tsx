import {
  Canvas,
  ClipOp,
  FilterMode,
  MipmapMode,
  PaintStyle,
  Picture,
  Skia,
  StrokeCap,
  type SkImage,
} from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { seededRandom } from '@/game/random';

import { ART_ASPECT, floorTop, GROUND } from './pen';
import type { PigMotion } from './pen-pig';

const COLORS = {
  bedding: '#f3dfb6',
  wall: '#ead0a2',
  wallAlt: '#e6c995',
  hay: '#d9b56a',
  locked: 'rgba(253,243,231,0.62)',
} as const;
const CORNER = 24;
const STRANDS_PER_AREA = 70;

export interface ScenePig {
  cardId: string;
  image: SkImage;
  motion: PigMotion;
}

export interface SceneItem {
  image: SkImage;
  x: number;
  y: number;
  w: number;
  h: number;
  /** The ground line it stands on: things lower down are nearer the front. */
  ground: number;
}

interface PenSceneProps {
  /** The pen on screen: one area's worth. */
  width: number;
  height: number;
  areas: number;
  /** Areas from the first that are open; the rest are veiled. */
  open: number;
  /** How far the pen is scrolled across its areas. */
  scrollX: SharedValue<number>;
  items: readonly SceneItem[];
  pigs: readonly ScenePig[];
  pigW: number;
}

/**
 * Draws the whole pen in one canvas, every frame: bedding, walls, the items
 * in their spots and every guinea pig, nearer ones over those behind, each
 * from a pre-rendered image moved by its shared values. One canvas redrawn
 * as a single picture, rather than a canvas per guinea pig, so moving and
 * reordering them never makes one flash or go blank.
 *
 * Touch isn't handled here: each guinea pig has an invisible view on top that
 * follows it (see PenPig).
 */
export function PenScene({ width, height, areas, open, scrollX, items, pigs, pigW }: PenSceneProps) {
  const worldW = width * areas;
  const wallH = floorTop(height);
  const pigH = pigW * ART_ASPECT;

  const strands = useMemo(() => {
    const rand = seededRandom(9);
    const b = Skia.PathBuilder.Make();
    for (let i = 0; i < STRANDS_PER_AREA * areas; i++) {
      const x = rand() * worldW;
      const y = wallH + rand() * (height - wallH);
      const angle = rand() * Math.PI;
      const len = 6 + rand() * 8;
      b.moveTo(x, y);
      b.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    }
    return b.build();
  }, [worldW, wallH, height, areas]);

  const picture = useDerivedValue(() => {
    const recorder = Skia.PictureRecorder();
    const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, width, height));
    const paint = Skia.Paint();
    paint.setAntiAlias(true);

    canvas.clipRRect(Skia.RRectXY(Skia.XYWHRect(0, 0, width, height), CORNER, CORNER), ClipOp.Intersect, true);
    canvas.translate(-scrollX.get(), 0);

    // Floor and walls, the wall a little different area to area.
    paint.setColor(Skia.Color(COLORS.bedding));
    canvas.drawRect(Skia.XYWHRect(0, 0, worldW, height), paint);
    for (let a = 0; a < areas; a++) {
      paint.setColor(Skia.Color(a % 2 === 0 ? COLORS.wall : COLORS.wallAlt));
      canvas.drawRect(Skia.XYWHRect(a * width, 0, width, wallH), paint);
    }
    const hay = Skia.Paint();
    hay.setAntiAlias(true);
    hay.setColor(Skia.Color(COLORS.hay));
    hay.setAlphaf(0.6);
    hay.setStyle(PaintStyle.Stroke);
    hay.setStrokeWidth(1.6);
    hay.setStrokeCap(StrokeCap.Round);
    canvas.drawPath(strands, hay);

    // Items and guinea pigs, back to front by where they stand.
    const order: { depth: number; index: number; pig: boolean }[] = [];
    for (let i = 0; i < items.length; i++) order.push({ depth: items[i].ground, index: i, pig: false });
    for (let i = 0; i < pigs.length; i++) {
      order.push({ depth: pigs[i].motion.y.get() + pigH * GROUND, index: i, pig: true });
    }
    // An insertion sort, written out: a comparator passed to sort() would be
    // lifted out of this worklet by the React Compiler and can't run here.
    for (let i = 1; i < order.length; i++) {
      const entry = order[i];
      let j = i - 1;
      while (j >= 0 && order[j].depth > entry.depth) {
        order[j + 1] = order[j];
        j--;
      }
      order[j + 1] = entry;
    }

    paint.setColor(Skia.Color('white'));
    for (const entry of order) {
      if (!entry.pig) {
        const item = items[entry.index];
        const src = Skia.XYWHRect(0, 0, item.image.width(), item.image.height());
        canvas.drawImageRectOptions(
          item.image,
          src,
          Skia.XYWHRect(item.x, item.y, item.w, item.h),
          FilterMode.Linear,
          MipmapMode.None,
          paint,
        );
        continue;
      }
      const { image, motion } = pigs[entry.index];
      // The same moves the old per-pig views made: a hop, a head shake, facing
      // the way it walks, and a waddle while walking. Popcorning, it waddles
      // harder as it zooms and twists up into each hop.
      const x = motion.x.get() + motion.shake.get() * pigW * 0.06;
      const y = motion.y.get() - motion.hop.get() * pigH * 0.45;
      const popping = motion.popcorn.get();
      const waddle = motion.walking.get() * (motion.waddle.get() - 0.5) * (7 + popping * 9);
      const tilt = waddle - popping * motion.hop.get() * 22;
      canvas.save();
      canvas.translate(x + pigW / 2, y + pigH / 2);
      canvas.scale(motion.facing.get(), 1);
      canvas.rotate(tilt, 0, 0);
      canvas.drawImageRectOptions(
        image,
        Skia.XYWHRect(0, 0, image.width(), image.height()),
        Skia.XYWHRect(-pigW / 2, -pigH / 2, pigW, pigH),
        FilterMode.Linear,
        MipmapMode.None,
        paint,
      );
      canvas.restore();
    }

    // Areas not open yet sit behind a veil; a sign on top says how to open them.
    paint.setColor(Skia.Color(COLORS.locked));
    for (let a = open; a < areas; a++) canvas.drawRect(Skia.XYWHRect(a * width, 0, width, height), paint);

    return recorder.finishRecordingAsPicture();
  });

  return (
    <Canvas style={{ width, height }}>
      <Picture picture={picture} />
    </Canvas>
  );
}
