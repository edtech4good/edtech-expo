/**
 * How many kids cards sit in a row, and how wide each is. The cards and the
 * lists' `numColumns` both read this, so a list never asks for more columns
 * than its cards leave room for. Pure (no react-native), so it can be tested
 * at every width under node.
 *
 *  - progress (the wide module and lesson cards): one column under 640, two
 *    from 640, three from 1040, then as many 395-wide cards as fit above 1280.
 *  - dashboard (the tall subject and course cards): two under 600, three from
 *    600, five from 920, then as many 227-wide cards as fit above 1280.
 *
 * `gap` is the space left of each card (and, for the arithmetic, right of the
 * last one): columns * cardWidth + gap * (columns + 1) fits the window.
 */
export type KidsGridKind = 'progress' | 'dashboard';

const PROGRESS = { card: 395, maxCard: 480 };
const DASHBOARD = { card: 227, maxCard: 227 };
const WIDE_ABOVE = 1280;

function columnsFor(kind: KidsGridKind, width: number, gap: number): number {
  const asManyAsFit = (card: number) => Math.floor((width - gap) / (card + gap));
  if (kind === 'progress') {
    if (width > WIDE_ABOVE) return asManyAsFit(PROGRESS.card);
    if (width >= 1040) return 3;
    if (width >= 640) return 2;
    return 1;
  }
  if (width > WIDE_ABOVE) return asManyAsFit(DASHBOARD.card);
  if (width >= 920) return 5;
  if (width >= 600) return 3;
  return 2;
}

export function kidsGrid(
  kind: KidsGridKind,
  windowWidth: number,
  gap = 16,
): { columns: number; cardWidth: number } {
  const columns = columnsFor(kind, windowWidth, gap);
  let cardWidth = Math.floor((windowWidth - gap * (columns + 1)) / columns);
  if (kind === 'progress' && columns > 1) {
    cardWidth = Math.min(cardWidth, PROGRESS.maxCard);
  }
  if (kind === 'dashboard' && windowWidth >= 920) {
    cardWidth = Math.min(cardWidth, DASHBOARD.maxCard);
  }
  return { columns, cardWidth: Math.max(0, cardWidth) };
}
