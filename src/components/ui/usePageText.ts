import { FontRole, FontWeight } from '@/constants';
import { typographyLanguage } from '@/i18n/typographyLanguage';
import { useAppSelector } from '@/redux';
import { getSelectedLanguage } from '@/redux/slices';
import { useDesign, useFont, useTypeRole } from '@/services';
import type { TextStyle } from 'react-native';
import { useTheme } from 'styled-components/native';

/**
 * Text style factory for the pages that set their type in exact sizes (My
 * progress, the teacher's pages). Latin gets the size asked for; Khmer (Noto
 * Sans Khmer for every role) gets a 13px floor, a 1.6x line height and never
 * any letter-spacing; kids has nothing under its caption size. No text box
 * should have a fixed height.
 *
 * `textLanguage` is for content in another language than the interface's (a
 * lesson's name): it picks the font and the line height, as in useFont.
 */
export default function usePageText(textLanguage?: string | null) {
  const theme = useTheme();
  const interfaceLanguage = useAppSelector(getSelectedLanguage);
  const isKhmer = textLanguage
    ? typographyLanguage(textLanguage, interfaceLanguage) === 'km'
    : interfaceLanguage === 'km';
  const { isCorporate } = useDesign();
  const caption = useTypeRole('caption', textLanguage);
  const fonts: Record<`${FontRole}-${FontWeight}`, string> = {
    'display-bold': useFont('bold', 'display', textLanguage),
    'display-semi': useFont('semi', 'display', textLanguage),
    'display-normal': useFont('normal', 'display', textLanguage),
    'body-bold': useFont('bold', 'body', textLanguage),
    'body-semi': useFont('semi', 'body', textLanguage),
    'body-normal': useFont('normal', 'body', textLanguage),
    'mono-bold': useFont('bold', 'mono', textLanguage),
    'mono-semi': useFont('semi', 'mono', textLanguage),
    'mono-normal': useFont('normal', 'mono', textLanguage),
  };

  const text = (
    role: FontRole,
    weight: FontWeight,
    size: number,
    color: string,
    latinLineHeight?: number,
  ): TextStyle => {
    // Kids has no type under 14: small text takes its caption size.
    const small = !isCorporate && size < 14;
    const floored = isKhmer ? Math.max(13, size) : size;
    const fontSize = small ? caption.fontSize : floored;
    const lineHeight = isKhmer
      ? Math.round(fontSize * 1.6)
      : latinLineHeight;
    return {
      fontFamily: fonts[`${role}-${weight}`],
      fontSize,
      lineHeight: small ? caption.lineHeight : lineHeight,
      letterSpacing: 0,
      color,
    };
  };

  return { text, isKhmer, theme };
}
