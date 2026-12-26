import { useDesign } from '@/services';
import { useTheme } from 'styled-components/native';

/**
 * The height of a progress bar on a page: corporate's own number for each
 * place; in kids the theme's, so that the edge leaves the colour as much room
 * as on the cards.
 */
export default function useBarHeight(): (corporate: number) => number {
  const theme = useTheme();
  const { isCorporate } = useDesign();
  return corporate => (isCorporate ? corporate : theme.progressBar.height);
}
