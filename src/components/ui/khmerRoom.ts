/**
 * Room for the lowest Khmer signs under a text that hides what is outside its
 * box (`numberOfLines`). In the app's Khmer font the deepest signs (a vowel
 * under a subscript) reach 0.57 of the font size below the baseline, more than
 * most line heights leave. The padding gives the ink its room; the equal
 * negative margin keeps everything around the text where it was.
 */
import { PixelRatio, Platform } from 'react-native';

/** The baseline stands this far below a line's middle, and ink may go this far further. */
export const INK_BELOW_MIDDLE = 0.96;
/** Below a line's middle, this far is where the next (cut away) line's tops show. */
const NEXT_LINE = 0.61;
/** The line height of a text given none, as a share of its size. */
export const NORMAL_LINE = 1.36;
const FLOAT_SLACK = 1e-6;

/**
 * Pass the sizes as written in the text's style: on a phone the room is worked
 * out for the system's text size, and in whole pixels. A text that does not
 * follow that size (`allowFontScaling={false}`) passes `false` as
 * `followsSystemSize`.
 */
export function khmerRoom(
  fontSize: number,
  lineHeight?: number,
  lines = 1,
  followsSystemSize = true,
):
  | { paddingBottom: number; marginBottom: number; minHeight?: number }
  | undefined {
  const phone = Platform.OS !== 'web';
  const scale = phone && followsSystemSize ? PixelRatio.getFontScale() : 1;
  const size = fontSize * scale;
  const line = (lineHeight ?? NORMAL_LINE * fontSize) * scale;
  // Room is counted in units of which there are `density` to one point: the
  // screen's pixels on a phone, whole points on the web.
  const density = phone ? PixelRatio.get() : 1;
  // The slack keeps a float a hair off a whole number from counting as more.
  let units = Math.ceil(
    Math.ceil(INK_BELOW_MIDDLE * size - line / 2) * density - FLOAT_SLACK,
  );
  // Above one line, more room would show the line that was cut away.
  if (lines > 1) {
    units = Math.min(
      units,
      Math.floor((line / 2 - NEXT_LINE * size) * density + FLOAT_SLACK),
    );
  }
  if (units <= 0) return undefined;
  // React Native rounds a text's padding down to whole pixels: stay just above
  // the pixel so that it lands on it.
  const above = (n: number) => (phone ? (n + 0.001) / density : n);
  const room = above(units);
  const padding = { paddingBottom: room, marginBottom: -room };
  // Android measures a line that will be shortened to "…" as less tall than it
  // draws it, and then cuts into the room. A least height of the line and the
  // room is what a text that is not shortened has anyway.
  if (Platform.OS !== 'android' || lines > 1 || lineHeight === undefined) {
    return padding;
  }
  // Counted in 32-bit numbers, as Android counts it: the fuller ones used here
  // can land a hair over a whole pixel, and a box one pixel too tall is clipped.
  const linePixels = Math.ceil(
    Math.fround(Math.fround(lineHeight) * Math.fround(density * scale)),
  );
  return { ...padding, minHeight: above(linePixels + units) };
}

export function hasKhmer(text: string): boolean {
  return /[\u1780-\u17FF]/.test(text);
}
