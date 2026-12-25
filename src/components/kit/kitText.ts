import { createContext, useContext } from 'react';
import { useTheme } from 'styled-components/native';
import { useAppSelector } from '@/redux';
import { getSelectedLanguage } from '@/redux/slices';
import { useFont } from '@/services';
import { typographyLanguage } from '@/i18n/typographyLanguage';
import useKidsTabletType from '../../services/hooks/useKidsTabletType';
import { scaled } from './kitScale';

/**
 * A scale set by the surrounding screen, which wins over the theme's: the
 * question shell provides 1 while its layout is compact (a short screen).
 */
export const KitScaleContext = createContext<number | null>(null);

/**
 * What the kit's sizes are multiplied by: the surrounding KitScaleContext if
 * there is one, else what the theme says for this form factor. The two
 * factors differ only in the kids design, so the kids rule for tablet type
 * decides which one applies.
 */
export function useKitScale(): number {
  const provided = useContext(KitScaleContext);
  const theme = useTheme();
  const kidsTabletType = useKidsTabletType();
  const { phone, tablet } = theme.kitScale;
  if (provided !== null) return provided;
  if (phone === tablet) return phone;
  return kidsTabletType() ? tablet : phone;
}

/**
 * Font and leading for tile and chip text: 17/22 Latin, 17/30 Khmer (design v2.1 Khmer scale),
 * times the theme's kit scale.
 * `textLanguage` is the language of a content text that is not the interface's
 * own (bilingual content); leave it out for interface strings.
 */
export function useTileText(textLanguage?: string | null) {
  const language = useAppSelector(getSelectedLanguage);
  const fontFamily = useFont('semi', 'body', textLanguage);
  const km = typographyLanguage(textLanguage, language) === 'km';
  const scale = useKitScale();
  return {
    fontFamily,
    fontSize: scaled(17, scale),
    lineHeight: scaled(km ? 30 : 22, scale),
    km,
  } as const;
}

/** 13/17 Latin, 13/22 Khmer, for captions and slot placeholders, times the theme's kit scale. */
export function useSmallText(textLanguage?: string | null) {
  const language = useAppSelector(getSelectedLanguage);
  const fontFamily = useFont('semi', 'body', textLanguage);
  const km = typographyLanguage(textLanguage, language) === 'km';
  const scale = useKitScale();
  return {
    fontFamily,
    fontSize: scaled(13, scale),
    lineHeight: scaled(km ? 22 : 17, scale),
    km,
  } as const;
}
