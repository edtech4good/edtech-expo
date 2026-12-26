import { MaterialIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { HIDE_FROM_SCREEN_READERS } from '@/components/ui/a11yHidden';
import usePageText from '@/components/ui/usePageText';

import type { ResultState } from '../logic/results';
import { useTextSize } from './sizes';

const ICONS = {
  passed: 'check',
  notYet: 'refresh',
  notTried: 'radio-button-unchecked',
} as const;

/** The words of a state, also for a row's spoken sentence: t(RESULT_KEYS[state]). */
export const RESULT_KEYS: Record<ResultState, string> = {
  passed: 'teacher.passed',
  notYet: 'teacher.notYet',
  notTried: 'teacher.notTried',
};

/** Passed, Not yet or Not tried: an icon and the word, never colour alone. */
export default function ResultTag({
  state,
  testID,
}: {
  state: ResultState;
  testID?: string;
}) {
  const { t } = useTranslation();
  const { text, theme } = usePageText();
  const size = useTextSize(13);
  const color = {
    passed: theme.colors.successText,
    notYet: theme.colors.warningText,
    notTried: theme.colors.onSurfaceVariant,
  }[state];
  return (
    <View testID={testID} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <MaterialIcons {...HIDE_FROM_SCREEN_READERS} name={ICONS[state]} size={18} color={color} />
      <Text style={[text('body', 'semi', size, color, 18), { flexShrink: 1 }]}>
        {t(RESULT_KEYS[state])}
      </Text>
    </View>
  );
}
