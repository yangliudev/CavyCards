import {
  Atlas,
  Circle,
  Group,
  Path,
  RoundedRect,
  Skia,
  useRSXformBuffer,
  useTexture,
} from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { seededRandom } from '@/features/cards/color';

import { clamp01 } from './motion';

/** Particle budget. The stress toggle raises the live count up to this. */
export const MAX_PARTICLES = 240;
export const NORMAL_PARTICLES = 80;
export const BURST_MS = 1700;

const SPRITE = 64;
const SPRITE_KINDS = 6;
const TEXTURE_SIZE = { width: SPRITE * SPRITE_KINDS, height: SPRITE };
const GRAVITY = 1500;

function star(cx: number, cy: number, outer: number, inner: number): string {
  let d = '';
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const r = k % 2 === 0 ? outer : inner;
    d += `${k === 0 ? 'M' : 'L'}${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)} `;
  }
  return d + 'Z';
}

const HEART = 'M32 50 C12 36 10 22 20 16 C26 12 31 16 32 20 C33 16 38 12 44 16 C54 22 52 36 32 50 Z';
const HAY = 'M12 46 Q30 12 52 22';

/** Six pastel confetti shapes side by side, rendered once into a texture. */
const spriteSheet = (
  <Group>
    <RoundedRect x={16} y={24} width={32} height={16} r={4} color="#f4a7b9" />
    <RoundedRect x={SPRITE + 18} y={22} width={28} height={20} r={4} color="#9fd8b8" />
    <Path path={star(SPRITE * 2 + 32, 33, 24, 11)} color="#f6d36b" />
    <Group transform={[{ translateX: SPRITE * 3 }]}>
      <Path path={HEART} color="#c9b3ee" />
    </Group>
    <Group transform={[{ translateX: SPRITE * 4 }]}>
      <Path path={HAY} color="#d9b56b" style="stroke" strokeWidth={6} strokeCap="round" />
    </Group>
    <Circle cx={SPRITE * 5 + 32} cy={32} r={13} color="#9cc9ee" />
  </Group>
);

interface Particle {
  ox: number;
  vx: number;
  vy: number;
  spin: number;
  scale: number;
  delay: number;
}

interface BurstParticlesProps {
  originX: number;
  originY: number;
  /** Horizontal span particles start from, i.e. the tear line. */
  spanX: number;
  /** 0..1 over BURST_MS; outside (0, 1) nothing is drawn. */
  progress: SharedValue<number>;
  /** How many of the MAX_PARTICLES are live. */
  count: SharedValue<number>;
}

/**
 * Confetti burst when the pack tears. One Atlas draw call for every particle;
 * positions are computed on the UI thread into a reused RSXform buffer.
 */
export function BurstParticles({ originX, originY, spanX, progress, count }: BurstParticlesProps) {
  const texture = useTexture(spriteSheet, TEXTURE_SIZE);
  const sprites = useMemo(
    () => Array.from({ length: MAX_PARTICLES }, (_, i) => Skia.XYWHRect((i % SPRITE_KINDS) * SPRITE, 0, SPRITE, SPRITE)),
    [],
  );
  const particles = useMemo<Particle[]>(() => {
    const rand = seededRandom(2026);
    return Array.from({ length: MAX_PARTICLES }, () => {
      const angle = -Math.PI / 2 + (rand() - 0.5) * 2.4;
      const speed = 420 + rand() * 520;
      return {
        ox: (rand() - 0.5) * spanX,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        spin: (rand() - 0.5) * 16,
        scale: 0.28 + rand() * 0.24,
        delay: rand() * 0.12,
      };
    });
  }, [spanX]);

  const transforms = useRSXformBuffer(MAX_PARTICLES, (val, i) => {
    'worklet';
    const t = progress.get();
    if (i >= count.get() || t <= 0 || t >= 1) {
      val.set(0, 0, -1000, -1000);
      return;
    }
    const p = particles[i];
    const local = clamp01((t - p.delay) / (1 - p.delay));
    const time = (local * BURST_MS) / 1000;
    const x = originX + p.ox + p.vx * time;
    const y = originY + p.vy * time + 0.5 * GRAVITY * time * time;
    const s = local <= 0 ? 0 : p.scale * (1 - local * local);
    const rot = p.spin * time;
    const scos = s * Math.cos(rot);
    const ssin = s * Math.sin(rot);
    const c = SPRITE / 2;
    // Rotate and scale about the sprite's center, then place it at (x, y).
    val.set(scos, ssin, x - (scos * c - ssin * c), y - (ssin * c + scos * c));
  });

  const opacity = useDerivedValue(() => {
    const t = progress.get();
    return t <= 0 || t >= 1 ? 0 : 1 - clamp01((t - 0.75) / 0.25);
  });

  return <Atlas image={texture} sprites={sprites} transforms={transforms} opacity={opacity} />;
}
