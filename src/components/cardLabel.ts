/**
 * One spoken sentence for a card: its parts joined by commas, without the
 * full stops (Latin or Khmer) the content may end with.
 */
export function cardLabel(...parts: Array<string | null | undefined>): string {
  return parts
    .map(part => (part ?? '').replace(/[\s.!?។៕]+$/u, '').trim())
    .filter(Boolean)
    .join(', ');
}
