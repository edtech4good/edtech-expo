/**
 * How many kids cards sit in a row, and how wide each is. The cards and the
 * lists' `numColumns` both read this (through useKidsGrid), so a list never
 * asks for more columns than its cards leave room for. Pure (no
 * react-native), so it can be tested at every width under node.
 *
 *  - progress (the wide module and lesson cards): one column under 720, two
 *    from 720, three from 1200, then as many 395-wide cards as fit above 1280.
 *    The cards of a row always fill the window.
 *  - dashboard (the tall subject and course cards): two under 600, three from
 *    600; from 768 as many as fit with none narrower than 215, at most five up
 *    to 1280; then as many 227-wide cards as fit. Above 1170 a card is no
 *    wider than 227.
 *
 * `gap` is the space left of each card (and, for the arithmetic, right of the
 * last one): columns * cardWidth + gap * (columns + 1) fits the window.
 */
export type KidsGridKind = 'progress' | 'dashboard';

const PROGRESS = { card: 395 };
const DASHBOARD = { card: 227, minCard: 215, capAbove: 1170 };
const WIDE_ABOVE = 1280;

function columnsFor(kind: KidsGridKind, width: number, gap: number): number {
  const asManyAsFit = (card: number) => Math.floor((width - gap) / (card + gap));
  if (kind === 'progress') {
    if (width > WIDE_ABOVE) return asManyAsFit(PROGRESS.card);
    if (width >= 1200) return 3;
    if (width >= 720) return 2;
    return 1;
  }
  if (width > WIDE_ABOVE) return asManyAsFit(DASHBOARD.card);
  // At least 215 wide each, which also means five at most up to 1280.
  if (width >= 768) return asManyAsFit(DASHBOARD.minCard);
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
  if (kind === 'dashboard' && windowWidth > DASHBOARD.capAbove) {
    cardWidth = Math.min(cardWidth, DASHBOARD.card);
  }
  return { columns, cardWidth: Math.max(0, cardWidth) };
}
