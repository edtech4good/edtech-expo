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
  lineHeight: number = NORMAL_LINE * fontSize,
  lines = 1,
  followsSystemSize = true,
): { paddingBottom: number; marginBottom: number } | undefined {
  const phone = Platform.OS !== 'web';
  const scale = phone && followsSystemSize ? PixelRatio.getFontScale() : 1;
  const size = fontSize * scale;
  const line = lineHeight * scale;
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
  const room = phone ? (units + 0.001) / density : units;
  return { paddingBottom: room, marginBottom: -room };
}

export function hasKhmer(text: string): boolean {
  return /[\u1780-\u17FF]/.test(text);
}
