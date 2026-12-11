/**
 * When a video that fails to play may count as "no playable media" and post the
 * one-shot completion (rpi-api#42), and when it may not (edtech-expo#143).
 *
 * A learning item with no media (an empty source, or a file that fails to load
 * at all) earns its points on open. A player that HAS played and then fails is
 * something else: the full-screen switch remounts the player, and a network
 * drop at that moment fails the reload. That is not "no media", and posting a
 * completion would mark the lesson watched when it was not.
 */

/**
 * True when this status says real media is loaded. Not just `isLoaded`: on the
 * web expo-av reports isLoaded as soon as the <video> element exists, before
 * any data or error, so a duration is what says the media really arrived.
 */
export function hasLoadedMedia(status: {
  isLoaded?: boolean;
  durationMillis?: number;
}): boolean {
  return (
    !!status.isLoaded &&
    typeof status.durationMillis === 'number' &&
    Number.isFinite(status.durationMillis) &&
    status.durationMillis > 0
  );
}

export function mayPostNoMediaCompletion(state: {
  everLoaded: boolean;
  alreadyPosted: boolean;
}): boolean {
  return !state.everLoaded && !state.alreadyPosted;
}

/**
 * What a failed load says about the file. Only "the file is missing or
 * cannot be decoded" may count as no media (the learner would otherwise be
 * stuck on an item with nothing to play); anything else, a dropped connection
 * or an unreachable file host, must not mark the item watched.
 *
 * What expo-av hands `onError`:
 *  - Android: the ExoPlayer exception's `toString()` for a load failure
 *    (SimpleExoPlayerData.onLoadError / onFatalError), e.g.
 *    `...HttpDataSource$InvalidResponseCodeException: Response code: 404`,
 *    `java.io.FileNotFoundException`. Those name a missing file. An unrecognised
 *    format or parser error is NOT taken as missing: behind a captive portal or
 *    a filtering proxy the link is up and the host answers 200 with HTML, which
 *    ExoPlayer reports as an unrecognised format, so it would credit a video
 *    the learner never saw (a genuinely corrupt file shows the message
 *    instead).
 *    A `...HttpDataSourceException: Unable to connect`, `UnknownHostException`
 *    or `SocketTimeoutException` is a network failure.
 *  - Web: the <video> element's raw error event is passed on and expo-av reads
 *    `nativeEvent.error` off it, so the string is undefined. A missing file
 *    cannot be told from an unreachable host there, so the web is always
 *    treated as a network failure (safe: no credit, message shown).
 * Offline is always a network failure, whatever the string says.
 */
export type LoadFailure = 'missing' | 'network';

const MISSING_FILE =
  /(Response code:\s*(404|410))|FileNotFoundException/i;

export function classifyLoadError(state: {
  error: unknown;
  isOffline: boolean;
}): LoadFailure {
  if (state.isOffline) return 'network';
  return typeof state.error === 'string' && MISSING_FILE.test(state.error)
    ? 'missing'
    : 'network';
}

/**
 * How long a mounted player with a real source may go without reporting loaded
 * media before the screen says the video is unavailable (60 s: ExoPlayer first
 * reports ready after the MP4 index plus a few seconds of buffer, which a 2G
 * line can take longer than 30 s to deliver). A file
 * host that accepts the connection and then never answers raises no player
 * error at all.
 */
export const STALL_MS = 60_000;
