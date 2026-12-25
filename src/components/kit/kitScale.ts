// The kit's scale arithmetic, with no react-native imports (tested in plain node).

/** A size at the kit's scale, in whole points. At scale 1 it is the size itself. */
export function scaled(size: number, scale: number): number {
  return Math.round(size * scale);
}
