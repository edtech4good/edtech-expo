/** What a page shows: its own answer, and a second one that part of it comes from. */
export interface KeptAnswer {
  data?: unknown;
  /** The last request failed; `data` is from `savedAt`. */
  stale: boolean;
  savedAt?: number;
}

/**
 * The note of a page made of two answers: when either of them is a kept one,
 * the page says so, with the older of their times. A page whose own answer has
 * nothing to show has no note.
 */
export function keptNote(
  page: KeptAnswer,
  other: KeptAnswer,
): { stale: boolean; savedAt?: number } {
  const kept = [page, other]
    .filter(answer => answer.stale && answer.savedAt !== undefined)
    .map(answer => answer.savedAt as number);
  const stale = page.data !== undefined && kept.length > 0;
  return { stale, savedAt: stale ? Math.min(...kept) : page.savedAt };
}
