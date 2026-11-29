// Speaks "you are offline" once per offline spell, on native screen readers.
//
// Every learner route holds its own OfflineBanner (and stacked routes stay
// mounted), so on a connection loss several banners turn visible in the same
// moment, and a screen opened while still offline mounts a fresh one. This
// module-level flag lets the first banner speak and the rest stay quiet until
// the connection returns. Announcing from each banner's own effect without it
// would read the same sentence once per mounted screen.

let announced = false;

/** A banner became visible: speak, unless another banner already did this spell. */
export function announceOfflineOnce(
  text: string,
  announce: (text: string) => void,
): void {
  if (announced) return;
  announced = true;
  announce(text);
}

/**
 * A banner that WAS visible is hidden again: the connection is back, so the
 * next loss is a new spell. Not called for a banner that mounts hidden (a
 * screen opened while offline starts online on native, until NetInfo answers).
 */
export function offlineSpellEnded(): void {
  announced = false;
}
