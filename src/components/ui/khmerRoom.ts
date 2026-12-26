/**
 * Room for the lowest Khmer signs under a text that hides what is outside its
 * box (`numberOfLines`). In the app's Khmer font the deepest signs (a vowel
 * under a subscript) reach 0.57 of the font size below the baseline, more than
 * most line heights leave. The padding gives the ink its room; the equal
 * negative margin keeps everything around the text where it was.
 */

/** The baseline stands this far below a line's middle, and ink may go this far further. */
const NEEDED = 0.96;
/** Below a line's middle, this far is where the next (cut away) line's tops show. */
const NEXT_LINE = 0.61;
/** The line height of a text given none, as a share of its size. */
const NORMAL_LINE = 1.36;

export function khmerRoom(
  fontSize: number,
  lineHeight: number = NORMAL_LINE * fontSize,
  lines = 1,
): { paddingBottom: number; marginBottom: number } | undefined {
  let room = Math.ceil(NEEDED * fontSize - lineHeight / 2);
  // Above one line, more room would show the line that was cut away.
  if (lines > 1) {
    room = Math.min(room, Math.floor(lineHeight / 2 - NEXT_LINE * fontSize));
  }
  return room > 0 ? { paddingBottom: room, marginBottom: -room } : undefined;
}

export function hasKhmer(text: string): boolean {
  return /[\u1780-\u17FF]/.test(text);
}
