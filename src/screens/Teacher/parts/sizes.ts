import { useDesign } from '@/services';

/**
 * A text size for the teacher's pages: as asked in corporate, at least 14 in
 * kids, which has nothing smaller. Give every size under 14 to usePageText
 * through this: asked for less than 14 in kids, usePageText would use the
 * caption size, which is 16 on a tablet, larger than the names beside it.
 */
export function useTextSize(size: number): number {
  const { isCorporate } = useDesign();
  return isCorporate ? size : Math.max(14, size);
}

/** The small print (usernames, notes, dates): 12.5, in kids 14. */
export function useSmallSize(): number {
  return useTextSize(12.5);
}
