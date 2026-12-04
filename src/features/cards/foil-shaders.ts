import { Skia, type SkRuntimeEffect } from '@shopify/react-native-skia';

/**
 * Animated card finishes as runtime shaders.
 *
 * Both are meant to be drawn on a plain <Rect> covering the card. They cut
 * their own rounded corners with a signed distance function, so tilting the
 * card in perspective never turns them into curved geometry, which is slow
 * (and on some GPUs rasterized on the CPU) once perspective is involved.
 *
 * Coordinates are the card's local coordinates, so the effect follows the
 * card through any 3D transform. Output is premultiplied, normal blending.
 */

const ROUND_RECT_SDF = `
float sdRoundRect(float2 p, float2 halfSize, float r) {
  float2 q = abs(p) - halfSize + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
// Coverage of a rounded rect at local point p, with a soft ~1 unit edge.
float roundRectMask(float2 p, float2 origin, float2 size, float r) {
  return clamp(0.5 - sdRoundRect(p - origin - size * 0.5, size * 0.5, r) / 0.8, 0.0, 1.0);
}
`;

/**
 * Holographic foil: a pastel rainbow film whose strength follows a fine
 * diffraction grating and a moving light sweep, plus white glare and
 * twinkling sparkles. Everything that moves is driven by uTilt (-1..1).
 */
const HOLO_SKSL = `
uniform float2 uSize;
uniform float uRadius;
uniform float2 uTilt;
uniform float uTime;
uniform float uStrength;
${ROUND_RECT_SDF}
half3 rainbow(float t) {
  return half3(0.5) + half3(0.5) * cos(6.28318 * (half3(t) + half3(0.0, 0.33, 0.67)));
}

float hash(float2 p) {
  return fract(sin(dot(p, float2(127.1, 311.7))) * 43758.5453);
}

half4 main(float2 pos) {
  float mask = roundRectMask(pos, float2(0.0), uSize, uRadius);
  float2 uv = pos / uSize;
  float2 tilt = uTilt;

  float band = uv.x * 0.9 + uv.y * 1.3 + tilt.x * 0.9 - tilt.y * 0.7;
  half3 film = mix(half3(1.0), rainbow(band), 0.8);

  float grating = 0.5 + 0.5 * sin((uv.x * 0.6 - uv.y) * 220.0 + tilt.x * 10.0);

  float sweepPos = 0.5 + tilt.x * 0.7 + tilt.y * 0.45;
  float d = (uv.x + uv.y) * 0.5 - sweepPos;
  float sweep = exp(-d * d * 55.0);

  float2 glareC = float2(0.5 - tilt.x * 0.55, 0.45 + tilt.y * 0.55);
  float glare = smoothstep(0.6, 0.0, length((uv - glareC) * float2(1.0, 0.75)));

  float2 grid = uv * float2(26.0, 36.0);
  float2 f = fract(grid) - 0.5;
  float h = hash(floor(grid));
  float twinkle = 0.5 + 0.5 * sin(h * 50.0 + tilt.x * 12.0 + tilt.y * 9.0 + uTime * 2.0);
  float sparkle = step(0.88, h) * smoothstep(0.22, 0.0, length(f)) * pow(twinkle, 6.0);

  float tiltAmount = clamp(length(tilt) * 1.4, 0.0, 1.0);
  float s = uStrength * mask;
  float a = s * (0.12 + 0.22 * tiltAmount) * (0.7 + 0.3 * grating) * (0.45 + 0.6 * sweep + 0.3 * glare);
  float w = s * (glare * 0.14 + sweep * 0.12 + sparkle * 0.9);

  float outA = clamp(a + w, 0.0, 1.0);
  half3 outRgb = min(film * a + half3(w), half3(outA));
  return half4(outRgb, outA);
}
`;

/**
 * Gold frame sheen: a narrow white band that slides across the frame (the
 * card minus its art window) as the card tilts.
 */
const GOLD_SHEEN_SKSL = `
uniform float2 uSize;
uniform float uRadius;
uniform float4 uArt;
uniform float uArtRadius;
uniform float2 uTilt;
${ROUND_RECT_SDF}
half4 main(float2 pos) {
  float ring = roundRectMask(pos, float2(0.0), uSize, uRadius) * (1.0 - roundRectMask(pos, uArt.xy, uArt.zw, uArtRadius));
  float2 uv = pos / uSize;
  float d = (uv.x + uv.y) * 0.5 - 0.5 - (uTilt.x * 0.9 + uTilt.y * 0.5) * 0.5;
  float a = ring * exp(-d * d * 160.0) * 0.5;
  return half4(half3(a), a);
}
`;

const cache: Record<string, SkRuntimeEffect> = {};

function compile(name: string, sksl: string): SkRuntimeEffect {
  if (!cache[name]) {
    const effect = Skia.RuntimeEffect.Make(sksl);
    if (!effect) throw new Error(`${name} shader failed to compile`);
    cache[name] = effect;
  }
  return cache[name];
}

export const getHoloEffect = () => compile('holo', HOLO_SKSL);
export const getGoldSheenEffect = () => compile('goldSheen', GOLD_SHEEN_SKSL);
