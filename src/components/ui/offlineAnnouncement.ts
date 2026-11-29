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

import { createAnnouncer, INITIAL_REGION_TEXT } from '../kit/announcerLogic';

let visibleBanners = 0;
let announced = false;

// Web: ONE app-wide polite live region (OfflineAnnouncerRegion, mounted once in
// the learner layout) filled by this module-level announcer: emptied first,
// filled a moment later (createAnnouncer), cleared when the spell ends. Banners
// do not draw regions of their own, so a screen opened while offline, which
// mounts its banner already visible, cannot fill a second one.
const regions = new Set<(text: string) => void>();
const setRegion = (text: string) => regions.forEach(set => set(text));
const webAnnouncer = createAnnouncer({
  platform: 'web',
  announceNative: () => undefined,
  setRegionText: setRegion,
  schedule: (fn, ms) => setTimeout(fn, ms),
  cancel: h => clearTimeout(h as ReturnType<typeof setTimeout>),
});

/** The region component registers its setter here (a test may add a spy); returns the unregister. */
export function registerOfflineRegion(set: (text: string) => void): () => void {
  regions.add(set);
  return () => {
    regions.delete(set);
  };
}

/** The `announce` to pass to bannerShown on web. */
export function announceOnWeb(text: string): void {
  webAnnouncer.announce(text);
}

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
  if (visibleBanners === 0) {
    announced = false;
    webAnnouncer.dispose();
    setRegion(INITIAL_REGION_TEXT);
  }
}

/** Test hook: forget everything. */
export function resetOfflineAnnouncement(): void {
  visibleBanners = 0;
  announced = false;
  webAnnouncer.dispose();
  setRegion(INITIAL_REGION_TEXT);
}
