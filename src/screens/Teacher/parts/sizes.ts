import { useDesign } from '@/services';

/**
 * The size of the small print on the teacher's pages (usernames, notes, dates):
 * 12.5 in corporate; 14 in kids, which has nothing smaller. Passing it to
 * usePageText keeps kids' small print below its names on every width (asked
 * for less than 14, usePageText would give kids its caption size, which is 16
 * on a tablet).
 */
export function useSmallSize(): number {
  const { isCorporate } = useDesign();
  return isCorporate ? 12.5 : 14;
}
