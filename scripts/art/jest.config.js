/**
 * Runs the art scripts in this folder (not part of `npm test`): they draw the
 * game's own Skia art with CanvasKit, Skia's web build, and save it as PNGs.
 * Run with `npm run make-art`.
 */
module.exports = {
  preset: 'jest-expo',
  rootDir: '../..',
  roots: ['<rootDir>/scripts/art'],
  testMatch: ['<rootDir>/scripts/art/*.art.tsx'],
  testEnvironment: '@shopify/react-native-skia/jestEnv.js',
  setupFiles: ['@shopify/react-native-skia/jestSetup.js'],
  // Draw offscreen with Skia's plain container, not the on-device one the native platforms pick.
  moduleNameMapper: {
    '^\\./Container$': '<rootDir>/node_modules/@shopify/react-native-skia/lib/commonjs/sksg/Container.js',
  },
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|@shopify/react-native-skia/lib/module))',
  ],
};
