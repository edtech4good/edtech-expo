import { MaterialIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { useTheme } from 'styled-components/native';

import { cardLabel } from '@/components/cardLabel';
import { HIDE_FROM_SCREEN_READERS } from '@/components/ui/a11yHidden';
import ProgressBar from '@/components/ui/ProgressBar';
import useBarHeight from '@/components/ui/useBarHeight';
import type { TeacherModuleAnswer, TeacherStanding } from '@/models';
import { useDesign } from '@/services';

import { ListCard, Spoken, useSmallSize } from '../parts';
import { passedShare, standingText } from './scoresLogic';
import useContentName from './useContentName';
import Words from './Words';

interface Line {
  key: string;
  /** Said only when the row has more than one quiz. */
  name?: { text: string; language: string };
  standing: TeacherStanding;
}

/** One lesson, or the module's quiz, with how the class stands on each quiz. */
function ScoreRow({
  number,
  name,
  lines,
  total,
  onPress,
  testID,
}: {
  /** "Lesson 7"; the module quiz has none. */
  number?: string;
  name: { text: string; language?: string };
  lines: Line[];
  /** The learners who take the module. */
  total: number;
  /** Without it (a lesson with no quiz) the row is not a button. */
  onPress?: () => void;
  testID: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { isCorporate } = useDesign();
  const small = useSmallSize();
  const barHeight = useBarHeight();
  const hard = lines.some(line => line.standing.hard)
    ? t(isCorporate ? 'teacher.scores.hardCohort' : 'teacher.scores.hardClass')
    : null;
  const nobody = t('teacher.scores.nobody');
  const noQuiz = t('teacher.scores.noQuiz');
  const said = (line: Line) =>
    line.standing.tried > 0 ? standingText(line.standing, total, t) : nobody;
  const spoken = cardLabel(
    number,
    name.text,
    hard,
    ...lines.flatMap(line => [line.name?.text, said(line)]),
    lines.length === 0 ? noQuiz : null,
  );
  const layout = { paddingVertical: 12, paddingHorizontal: 14, minHeight: 48, gap: 8 };

  const content = (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          {(!!number || !!hard) && (
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                alignItems: 'center',
                columnGap: 8,
                rowGap: 4,
              }}>
              {!!number && (
                <Words size={small} line={18} color="soft">
                  {number}
                </Words>
              )}
              {!!hard && (
                <View
                  testID={`${testID}-hard`}
                  style={{
                    borderRadius: 6,
                    paddingHorizontal: 8,
                    paddingVertical: 2,
                    // The warning colour at 18%, under its own text colour.
                    backgroundColor: `${theme.colors.warning}2E`,
                  }}>
                  <Words size={small} line={18} weight="semi" color="warning">
                    {hard}
                  </Words>
                </View>
              )}
            </View>
          )}
          <Words size={15} line={21} weight="semi" language={name.language}>
            {name.text}
          </Words>
        </View>
        {!!onPress && (
          <MaterialIcons
            {...HIDE_FROM_SCREEN_READERS}
            name="chevron-right"
            size={24}
            color={theme.colors.onBackground}
          />
        )}
      </View>
      {lines.length === 0 && (
        <Words size={small} line={18} color="soft">
          {noQuiz}
        </Words>
      )}
      {lines.map(line => (
        <View key={line.key} style={{ gap: 6 }}>
          {!!line.name && (
            <Words size={small} line={18} weight="semi" language={line.name.language}>
              {line.name.text}
            </Words>
          )}
          {line.standing.tried > 0 && (
            // The line under it says the numbers.
            <View {...HIDE_FROM_SCREEN_READERS}>
              <ProgressBar
                testID={`${testID}-bar`}
                progress={passedShare(line.standing.passed, total)}
                height={barHeight(6)}
              />
            </View>
          )}
          <Words size={small} line={18} color="soft">
            {said(line)}
          </Words>
        </View>
      ))}
    </>
  );

  if (!onPress) {
    return (
      <Spoken testID={testID} sentence={spoken} style={layout}>
        {content}
      </Spoken>
    );
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={spoken}
      onPress={onPress}
      style={({ pressed }) => [
        layout,
        pressed && { backgroundColor: theme.colors.surfaceVariant },
      ]}>
      {content}
    </Pressable>
  );
}

/**
 * A module's lessons by their number, its own quiz last: one card, or two
 * columns side by side on a wide window.
 */
export default function ScoreRows({
  module,
  wide,
  onLesson,
  onModuleQuiz,
}: {
  module: TeacherModuleAnswer;
  wide: boolean;
  onLesson: (lessonid: string) => void;
  onModuleQuiz: () => void;
}) {
  const { t } = useTranslation();
  const contentName = useContentName();
  const total = module.learners.length;
  const lessons = [...module.lessons].sort((a, b) => a.lessonorder - b.lessonorder);

  const rows = lessons.map(lesson => {
    const several = lesson.quizzes.length > 1;
    return (
      <ScoreRow
        key={lesson.lessonid}
        testID={`scores-lesson-${lesson.lessonid}`}
        number={t('screen.level.lessonChip', { n: lesson.lessonorder })}
        name={contentName(lesson, 'lessonname')}
        total={total}
        lines={lesson.quizzes.map(quiz => ({
          key: quiz.lessonquizid,
          name: several ? contentName(quiz, 'lessonquizname') : undefined,
          standing: quiz,
        }))}
        onPress={lesson.quizzes.length > 0 ? () => onLesson(lesson.lessonid) : undefined}
      />
    );
  });
  if (module.levelquiz) {
    rows.push(
      <ScoreRow
        key="module-quiz"
        testID="scores-module-quiz"
        name={{ text: t('screen.level.moduleQuiz.chip') }}
        total={total}
        lines={[{ key: 'module-quiz', standing: module.levelquiz }]}
        onPress={onModuleQuiz}
      />,
    );
  }

  if (!wide || rows.length < 2) return <ListCard testID="scores-rows">{rows}</ListCard>;
  const half = Math.ceil(rows.length / 2);
  return (
    <View testID="scores-rows" style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 18 }}>
      {[rows.slice(0, half), rows.slice(half)].map((column, index) => (
        <View key={index} style={{ flex: 1, minWidth: 0 }}>
          <ListCard testID={`scores-column-${index + 1}`}>{column}</ListCard>
        </View>
      ))}
    </View>
  );
}
