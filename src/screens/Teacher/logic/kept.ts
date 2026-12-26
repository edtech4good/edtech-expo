/** What a page shows: its own answer, and a second one that part of it comes from. */
export interface KeptAnswer {
  data?: { asof: string };
  /** The last request failed; `data` is kept from before. */
  stale: boolean;
  keptAsof?: string;
}

/**
 * The note of a page made of two answers: when either of them is a kept one,
 * the page says so, with the server's time of the older of them. A page whose
 * own answer has nothing to show has no note.
 */
export function keptNote(
  page: KeptAnswer,
  other: KeptAnswer,
): { stale: boolean; keptAsof?: string } {
  const [oldest] = [page, other]
    .filter(answer => answer.stale)
    .map(answer => answer.keptAsof ?? answer.data?.asof)
    .filter((asof): asof is string => asof !== undefined)
    .sort((a, b) => Date.parse(a) - Date.parse(b));
  const stale = page.data !== undefined && oldest !== undefined;
  return { stale, keptAsof: stale ? oldest : undefined };
}
