import { useMemo } from 'react';
import { useTheme } from 'styled-components/native';

import { useAppSelector } from '@/redux';
import { getSelectedLanguage } from '@/redux/slices';
import { FontRole } from '@/constants';
import { ThemeTypeScale, TypeScaleRole } from '@/themes/tokens/types';

import { typographyLanguage } from '@/i18n/typographyLanguage';
import useFont from './useFont';
import useNavShell from './useNavShell';

/** Maps a type-scale role to the font-family role useFont/theme.fonts key
 * off (display/body/mono). screenTitle and cardTitle use the display face;
 * button/body/caption use body; eyebrow uses mono — for Khmer these all
 * resolve to the same NotoSansKhmer family (see tokens/corporate.ts). */
const FAMILY_ROLE_BY_TYPE_ROLE: Record<TypeScaleRole, FontRole> = {
  screenTitle: 'display',
  cardTitle: 'display',
  button: 'body',
  body: 'body',
  caption: 'body',
  eyebrow: 'mono',
};

export interface TypeRoleResult {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
}

/**
 * Locale- and form-factor-aware type
 * scale per the v2.1 "Khmer type scale" handoff. Reads
 * `theme.typeScale[language][phone|tablet][role]` and resolves the concrete
 * font family via useFont, so callers get one object with everything a
 * <Text> needs: `{ fontFamily, fontSize, lineHeight }`.
 *
 * Which half of the scale is read is useNavShell's `usesTabletType`: for
 * corporate, having a permanent nav (the rail or the desktop sidebar); for
 * kids, a wide window that is not a phone. Everything else reads the phone
 * scale.
 */
export default function useTypeRole(
  role: TypeScaleRole,
  textLanguage?: string | null,
): TypeRoleResult {
  const theme = useTheme();
  const selectedLanguage = useAppSelector(getSelectedLanguage);
  const { usesTabletType } = useNavShell();

  const formFactor: 'phone' | 'tablet' = usesTabletType ? 'tablet' : 'phone';
  // `selectedLanguage` comes back typed `any` (RootState is inferred from a
  // reducer typed `state: any`), so without an explicit narrowing step here
  // `theme.typeScale[selectedLanguage]` indexes with `any` and TS can't catch
  // a bad key — that's what surfaces as TS7053 once the old cast is removed.
  // Narrowing to the known locales keeps the index type-safe *and* gives any
  // locale that isn't 'km' (including a future one redux knows about before
  // theme.typeScale does) an English fallback.
  // `textLanguage` is the language of a content text that is not the
  // interface's own (bilingual content); it picks the scale and the font.
  const lang: keyof ThemeTypeScale = typographyLanguage(textLanguage, selectedLanguage);
  const languageScale = theme.typeScale[lang];
  const spec = languageScale[formFactor][role];

  const fontFamily = useFont(spec.weight, FAMILY_ROLE_BY_TYPE_ROLE[role], textLanguage);

  return useMemo(
    () => ({
      fontFamily,
      fontSize: spec.fontSize,
      lineHeight: spec.lineHeight,
    }),
    [fontFamily, spec.fontSize, spec.lineHeight],
  );
}
