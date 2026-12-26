/**
 * Props that take a node out of the screen reader's reading order, on every
 * platform the app runs on. Spread them: `<Text {...HIDE_FROM_SCREEN_READERS}>`.
 * The same set the Result, Matching and awards code already writes out by hand.
 *
 *  - HIDE_FROM_SCREEN_READERS: visible text that another node already says
 *    (a screen's eyebrow that repeats the header title). Hides its descendants too.
 *  - DECORATIVE_IMAGE: a picture that carries no information the text beside it
 *    does not. Question and option pictures are NOT decorative; they keep their
 *    labels.
 */
export const HIDE_FROM_SCREEN_READERS = {
  importantForAccessibility: 'no-hide-descendants',
  accessibilityElementsHidden: true,
  'aria-hidden': true,
} as const;

export const DECORATIVE_IMAGE = {
  accessible: false,
  importantForAccessibility: 'no',
  accessibilityElementsHidden: true,
  'aria-hidden': true,
} as const;

/**
 * A text a screen reader reads but nobody sees: the web's stand-in for an
 * accessibilityLabel on a node that is not a control, which browsers ignore.
 */
export const VISUALLY_HIDDEN = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  opacity: 0,
} as const;
