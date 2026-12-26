import { useCallback } from 'react';

import { textOf, type ContentText, type TranslatableRow } from '@/i18n/contentText';
import { useAppSelector } from '@/redux';
import { getSelectedLanguage } from '@/redux/slices';

import { scriptLanguage } from '../logic/people';

/**
 * The name of a lesson, module or quiz in the interface's language where it is
 * translated, with the language to set it in.
 */
export default function useContentName() {
  const language = useAppSelector(getSelectedLanguage);
  return useCallback(
    (row: object, field: string): ContentText => {
      const found = textOf(row as TranslatableRow, field, undefined, language);
      return { text: found.text, language: scriptLanguage(found.text) ?? found.language };
    },
    [language],
  );
}
