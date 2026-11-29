// Speaks "you are offline" once per offline spell, on native screen readers.
//
// Every learner route holds its own OfflineBanner (and stacked routes stay
// mounted), so on a connection loss several banners turn visible in the same
// moment, and a screen opened while still offline mounts a fresh one. The
// first banner to show speaks; the rest stay quiet. The spell ends when NO
// banner is visible any more: banners are counted, one on show, one off on hide
// and on unmount while visible. (A bare "was announced" flag would stay set if
// every visible banner unmounted while offline, e.g. logout to Login, and every
// later spell would be silent.)

let visibleBanners = 0;
let announced = false;

/** A banner became visible: speak, unless another banner already did this spell. */
export function bannerShown(text: string, announce: (text: string) => void): void {
  visibleBanners += 1;
  if (announced) return;
  announced = true;
  announce(text);
}

/**
 * A visible banner was hidden or unmounted. Not called for a banner that mounts
 * hidden (native starts online until NetInfo answers).
 */
export function bannerHidden(): void {
  visibleBanners = Math.max(0, visibleBanners - 1);
  if (visibleBanners === 0) announced = false;
}

/** Test hook: forget everything. */
export function resetOfflineAnnouncement(): void {
  visibleBanners = 0;
  announced = false;
}
