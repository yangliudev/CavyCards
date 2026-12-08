import { SkiaViewNativeId } from '@shopify/react-native-skia/src/views/SkiaViewNativeId';

/*
 * Numbers this run's Skia canvases past every earlier run's. Import it before
 * any canvas mounts.
 *
 * Skia's native side keeps a registry of canvases by id that outlives a
 * JavaScript reload (a dev reload, or an update applied while the app is
 * open), and it marks a removed canvas's id as dead. A reloaded app numbers
 * its canvases from 1000 again, so a new canvas can get a dead id, and then
 * its picture is thrown away if it arrives before the native view registers.
 * A card row sends its picture just once, so the row stays blank (Skia 2.14
 * on Android). Counting from the clock keeps ids from repeating, since no run
 * makes a canvas every millisecond. Ids must fit in a 32-bit int, which still
 * leaves room for 147 million canvases a run.
 */
SkiaViewNativeId.current = 1000 + (Date.now() % 2_000_000_000);
