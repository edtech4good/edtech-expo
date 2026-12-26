/** What a page shows: its own answer, and a second one that part of it comes from. */
export interface KeptAnswer {
  data?: { asof: string };
  /** The last request failed; `data` is kept from before. */
  stale: boolean;
  keptAsof?: string;
}

/**
 * The note of a page: when its own answer is a kept one, or a second one that
 * it draws from, the page says so, with the server's time of the older of them.
 * A page whose own answer has nothing to show has no note.
 */
export function keptNote(
  page: KeptAnswer,
  drawn: KeptAnswer,
): { stale: boolean; keptAsof?: string } {
  const [oldest] = [page, drawn]
    .filter(answer => answer.stale)
    .map(answer => answer.keptAsof ?? answer.data?.asof)
    .filter((asof): asof is string => asof !== undefined)
    .sort((a, b) => Date.parse(a) - Date.parse(b));
  const stale = page.data !== undefined && oldest !== undefined;
  return { stale, keptAsof: stale ? oldest : undefined };
}
