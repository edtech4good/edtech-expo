import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';

import { cardLabel } from '@/components/cardLabel';
import AppButton from '@/components/ui/AppButton';
import { HIDE_FROM_SCREEN_READERS } from '@/components/ui/a11yHidden';
import PageCard from '@/components/ui/PageCard';
import usePageText from '@/components/ui/usePageText';
import type {
  TeacherQuestionStanding,
  TeacherQuizAnswer,
  TeacherQuizStanding,
} from '@/models';
import { useAppSelector } from '@/redux';
import { getSelectedLanguage } from '@/redux/slices';

import { listNames, scriptLanguage, type ListName } from '../logic/people';
import { percentText, resultPercent } from '../logic/results';
import {
  ChoiceChips,
  LearnerAvatar,
  ListCard,
  ListRow,
  PageHeading,
  PersonName,
  ResultTag,
  RESULT_KEYS,
  useSmallSize,
} from '../parts';
import { moveFocusTo } from '../parts/focus';
import {
  filterResults,
  learnerResults,
  hardestQuestions,
  questionWords,
  RESULT_FILTERS,
  standingText,
  type LearnerResult,
  type ResultFilter,
} from './scoresLogic';
import useContentName from './useContentName';
import Words from './Words';

const QUESTIONS_AT_FIRST = 5;

function LearnerRow({
  row,
  called: { name, username },
  onPress,
}: {
  row: LearnerResult;
  called: ListName;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const small = useSmallSize();
  const { learner, result, state } = row;
  const { text: nameText, theme } = usePageText(scriptLanguage(name));
  const tries = result
    ? t('teacher.tries', { count: result.tries })
    : t('teacher.noResult');
  const percent = result
    ? percentText(resultPercent(result.best, result.passed))
    : null;
  return (
    <ListRow
      testID={`quiz-learner-${learner.studentid}`}
      spoken={cardLabel(name, username, tries, percent, t(RESULT_KEYS[state]))}
      onPress={onPress}
      arrow={false}
      leading={<LearnerAvatar learner={learner} />}
      trailing={
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'flex-end',
            // Narrow: what this leaves is the name's.
            columnGap: 8,
          }}>
          {!!percent && (
            <Words size={15} line={21} weight="bold">
              {percent}
            </Words>
          )}
          {/* One width for the tags, so that the percents stand in a line. */}
          <View style={{ minWidth: 84 }}>
            <ResultTag state={state} />
          </View>
        </View>
      }>
      <PersonName
        name={name}
        username={username}
        // A long name breaks instead of running into the percent.
        style={[nameText('body', 'semi', 15, theme.colors.onBackground, 21), { minWidth: 0 }]}
      />
      <Words size={small} line={18} color="soft">
        {tries}
      </Words>
    </ListRow>
  );
}

/** `missed` empty: everybody who tried got every question right. */
function HardestQuestions({ missed }: { missed: TeacherQuestionStanding[] }) {
  const { t } = useTranslation();
  const language = useAppSelector(getSelectedLanguage);
  const small = useSmallSize();
  const [all, setAll] = useState(false);
  // "Show all" goes away: the focus goes on to the first of the rows it brought.
  const firstNew = useRef<View>(null);
  useEffect(() => {
    if (all) moveFocusTo(firstNew.current);
  }, [all]);
  return (
    <View testID="quiz-questions" style={{ gap: 10 }}>
      <View>
        <PageHeading title={t('teacher.questions.title')} />
        <Words size={small} line={18} color="soft">
          {t('teacher.questions.note')}
        </Words>
      </View>
      {missed.length === 0 ? (
        <PageCard padding={14}>
          <Words size={15} line={21}>
            {t('teacher.questions.allRight')}
          </Words>
        </PageCard>
      ) : (
        <ListCard>
          {(all ? missed : missed.slice(0, QUESTIONS_AT_FIRST)).map((item, index) => {
            const number = t('teacher.questions.number', { n: item.number });
            const right = t('teacher.questions.right', {
              right: item.right,
              tried: item.tried,
            });
            const words = questionWords(item.question, language);
            const spoken = cardLabel(number, words?.spoken, right);
            const row = (
              <ListRow
                key={item.question.questionid}
                testID={`quiz-question-${item.number}`}
                spoken={spoken}>
                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    columnGap: 12,
                  }}>
                  <Words size={15} line={21} weight="semi">
                    {number}
                  </Words>
                  <Words size={small} line={18} color="soft">
                    {right}
                  </Words>
                </View>
                {!!words && (
                  <Words size={14} line={20} language={words.language} numberOfLines={2}>
                    {words.text}
                  </Words>
                )}
              </ListRow>
            );
            if (index !== QUESTIONS_AT_FIRST) return row;
            // A row is no button: something around it takes the focus.
            const own = {
              key: item.question.questionid,
              ref: firstNew,
              testID: 'quiz-questions-first-new',
            };
            if (Platform.OS === 'web') {
              // With what react-native's types do not know of a browser.
              return (
                <View
                  {...own}
                  key={own.key}
                  {...({ tabIndex: -1, style: { outlineOffset: -2 } } as object)}>
                  {row}
                </View>
              );
            }
            // A phone: this is the one element a screen reader meets, not the
            // row's own sentence again.
            return (
              <View {...own} key={own.key} accessible accessibilityLabel={spoken}>
                <View {...HIDE_FROM_SCREEN_READERS}>{row}</View>
              </View>
            );
          })}
        </ListCard>
      )}
      {!all && missed.length > QUESTIONS_AT_FIRST && (
        <AppButton
          testID="quiz-questions-all"
          variant="secondary"
          label={t('teacher.showAll', { count: missed.length })}
          onPress={() => setAll(true)}
          fullWidth
        />
      )}
    </View>
  );
}

/** Everything about the chosen quiz. */
function ChosenQuiz({
  quiz,
  answer,
  wide,
  chips,
  filter,
  onFilter,
  onLearner,
}: {
  quiz: TeacherQuizStanding;
  answer: TeacherQuizAnswer;
  wide: boolean;
  chips: React.ReactNode;
  filter: ResultFilter;
  onFilter: (filter: ResultFilter) => void;
  onLearner: (studentid: string) => void;
}) {
  const { t } = useTranslation();
  const small = useSmallSize();
  const rows = learnerResults(answer.learners, quiz.results);
  const missed = hardestQuestions(quiz);
  const shown = filterResults(rows, filter);
  // Everybody who takes the module, whatever is filtered away.
  const names = listNames(answer.learners);
  const named = answer.lesson
    ? { row: answer.lesson, field: 'lessonname' }
    : { row: answer.level, field: 'levelname' };
  const contentName = useContentName();
  const name = contentName(named.row, named.field);
  const className = answer.class.standardname;
  const line = `${className} · ${standingText(quiz, answer.learners.length, t)}`;

  return (
    <>
      <View>
        <Words
          header
          role="display"
          weight="bold"
          size={18}
          line={23}
          language={name.language}>
          {name.text}
        </Words>
        <Words size={small} line={18} color="soft" language={scriptLanguage(className)}>
          {line}
        </Words>
      </View>
      {chips}
      <ChoiceChips
        testID="quiz-filter"
        label={t('teacher.filter.by')}
        value={filter}
        onChange={onFilter}
        options={RESULT_FILTERS.map(id => ({
          id,
          label: t(`teacher.filter.${id}`, { count: filterResults(rows, id).length }),
        }))}
      />
      <View
        style={
          wide
            ? { flexDirection: 'row', alignItems: 'flex-start', gap: 18 }
            : { gap: 14 }
        }>
        <View testID="quiz-learners" style={wide ? { flex: 1, minWidth: 0 } : undefined}>
          {shown.length === 0 ? (
            <PageCard padding={14}>
              <Words size={15} line={21} color="soft">
                {t('teacher.filter.nobody')}
              </Words>
            </PageCard>
          ) : (
            <ListCard>
              {shown.map(row => (
                <LearnerRow
                  key={row.learner.studentid}
                  row={row}
                  called={names.get(row.learner.studentid) as ListName}
                  onPress={() => onLearner(row.learner.studentid)}
                />
              ))}
            </ListCard>
          )}
        </View>
        {!!missed && (
          <View style={wide ? { flex: 1, minWidth: 0 } : undefined}>
            {/* Another quiz's questions are five again. */}
            <HardestQuestions key={quizId(quiz)} missed={missed} />
          </View>
        )}
      </View>
    </>
  );
}

const quizId = (quiz: TeacherQuizStanding) => quiz.lessonquizid ?? 'module';

/** A lesson's quizzes, or a module's own quiz: who passed and what went wrong. */
export default function QuizView({
  answer,
  wide,
  onLearner,
}: {
  answer: TeacherQuizAnswer;
  wide: boolean;
  onLearner: (studentid: string) => void;
}) {
  const { t } = useTranslation();
  const contentName = useContentName();
  const [chosen, setChosen] = useState<string>();
  // The filter is one quiz's: another quiz starts at "All".
  const [filtered, setFiltered] = useState<{ quiz: string; filter: ResultFilter }>();
  const quiz = answer.quizzes.find(q => quizId(q) === chosen) ?? answer.quizzes[0];

  // A lesson reached by its address can have no quiz.
  if (!quiz) {
    const name = contentName(answer.lesson ?? answer.level, answer.lesson ? 'lessonname' : 'levelname');
    return (
      <View style={{ gap: 6 }}>
        <Words header role="display" weight="bold" size={18} line={23} language={name.language}>
          {name.text}
        </Words>
        <Words size={15} line={21} color="soft">
          {t('teacher.scores.noQuiz')}
        </Words>
      </View>
    );
  }

  return (
    // No key: rebuilding the choice of quizzes would drop the keyboard focus.
    <ChosenQuiz
      quiz={quiz}
      filter={filtered?.quiz === quizId(quiz) ? filtered.filter : 'all'}
      onFilter={filter => setFiltered({ quiz: quizId(quiz), filter })}
      answer={answer}
      wide={wide}
      onLearner={onLearner}
      chips={
        answer.quizzes.length > 1 && (
          <ChoiceChips
            testID="quiz-choice"
            label={t('teacher.learner.quizzes')}
            value={quizId(quiz)}
            onChange={id => {
              setChosen(id);
              setFiltered(undefined);
            }}
            options={answer.quizzes.map(q => {
              const name = contentName(q, 'lessonquizname');
              return { id: quizId(q), label: name.text, labelLanguage: name.language };
            })}
          />
        )
      }
    />
  );
}
