// The first value of the connectivity signal, before any event arrives. Pure so a
// test can read it. On web a screen opened while already offline must start
// offline (the window events only fire on a change); native starts online and
// lets NetInfo answer, as before.
export function initialOffline(
  os: string,
  nav: { onLine?: boolean } | undefined | null,
): boolean {
  return os === 'web' && nav?.onLine === false;
}

// The flag from each NetInfo event. On web the browser's navigator.onLine is the
// answer, and NetInfo's isConnected is ignored: it can re-send an older state after
// the browser has gone offline. Elsewhere isConnected is the answer; null (unknown)
// counts as online, as it always has.
export function isOfflineNow(
  os: string,
  nav: { onLine?: boolean } | undefined | null,
  state: { isConnected?: boolean | null } | undefined | null,
): boolean {
  if (os === 'web') return nav?.onLine === false;
  return state?.isConnected === false;
}
