import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, useWindowDimensions, View } from 'react-native';

import { cardLabel } from '@/components/cardLabel';
import AppButton from '@/components/ui/AppButton';
import usePageText from '@/components/ui/usePageText';

import { ListCard, ListRow, PageHeading, RESULT_KEYS, ResultTag, useSmallSize } from '../parts';
import type { QuizRow } from './rows';

export const QUIZZES_SHOWN = 10;

function Row({ row }: { row: QuizRow }) {
  const { t } = useTranslation();
  const { text: titleText, theme } = usePageText(row.title.language);
  const { text: detailText } = usePageText(row.detail.language);
  const { text } = usePageText();
  const small = useSmallSize();
  const { fontScale } = useWindowDimensions();
  return (
    <ListRow
      testID="teacher-quiz-row"
      spoken={cardLabel(row.title.text, row.detail.text, row.percent, t(RESULT_KEYS[row.state]))}
      trailing={
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 }}>
          <Text style={text('body', 'bold', 15, theme.colors.onBackground, 21)}>{row.percent}</Text>
          {/* One width for both words, so that the percents line up. */}
          <View style={{ minWidth: 86 * Math.max(1, fontScale ?? 1) }}>
            <ResultTag state={row.state} />
          </View>
        </View>
      }>
      <Text style={titleText('body', 'semi', 15, theme.colors.onBackground, 21)}>{row.title.text}</Text>
      <Text style={detailText('body', 'normal', small, theme.colors.onSurfaceVariant, 18)}>
        {row.detail.text}
      </Text>
    </ListRow>
  );
}

/** The quizzes the learner tried, newest first: ten, then all of them. */
export default function QuizList({ rows }: { rows: QuizRow[] }) {
  const { t } = useTranslation();
  const { text, theme } = usePageText();
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, QUIZZES_SHOWN);
  return (
    <View testID="teacher-learner-quizzes" style={{ gap: 10 }}>
      <PageHeading title={t('teacher.learner.quizzes')} />
      {rows.length === 0 && (
        <Text style={text('body', 'normal', 14, theme.colors.onSurfaceVariant, 20)}>
          {t('teacher.learner.noQuizzes')}
        </Text>
      )}
      <ListCard>
        {shown.map(row => (
          <Row key={row.key} row={row} />
        ))}
      </ListCard>
      {shown.length < rows.length && (
        <AppButton
          testID="teacher-quiz-show-all"
          variant="secondary"
          size="md"
          fullWidth
          label={t('teacher.showAll', { count: rows.length })}
          onPress={() => setAll(true)}
        />
      )}
    </View>
  );
}
