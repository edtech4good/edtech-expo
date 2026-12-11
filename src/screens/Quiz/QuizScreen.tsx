import {
  BackButton,
  DefaultBackgroundImage,
  GenericModal,
  LayoutScrollView,
  PracticeContent,
} from '@/components';
import EyebrowText from '@/components/ui/EyebrowText';
import ProgressBar from '@/components/ui/ProgressBar';
import {
  LessonQuiz,
  LessonQuizResource,
  LevelQuizQuestionResult,
  LevelQuizResource,
  LevelQuizResult,
  ModalHandler,
  PracticeHandler,
  QuizQuestionResult,
  QuizResult,
} from '@/models';
import { useAppDispatch, useAppSelector } from '@/redux';
import {
  ActivityProgressActions,
  getProfile,
  getSelectedLanguage,
  getSelectedLesson,
  getSelectedModule,
  getSelectedUnit,
} from '@/redux/slices';
import {
  useDesign,
  useFont,
  useNavShell,
  useQuiz,
  useResult,
  notifyResultQueued,
} from '@/services';
import { NAV_RAIL_WIDTH } from '@/components/ui/NavRail';
import { NAV_SIDEBAR_WIDTH } from '@/components/ui/NavSidebar';
import { PASS_PERCENTAGE } from '@/constants';
import {
  ActivityIndicator,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { createTimeStamp } from '@/utils';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTheme } from 'styled-components/native';
import ResultPopUpModal from '../Practice/Components/ResultPopUpModal';
import _ from 'lodash';
import PracticeMCQText from '../Practice/Components/MCQText/PracticeMCQText';
import PracticeMCQImage from '../Practice/Components/MCQImage/PracticeMCQImage';
import { toLevelQuizQuestionResult, toQuizQuestionResult } from '@/transforms';
import { localAttemptStatus } from '@/screens/LevelSelection/moduleQuiz';
import PracticeArrangeText from '../Practice/Components/ArrangeText/PracticeArrangeText';
import PracticeFillBlank from '../Practice/Components/FillBlank/PracticeFillBlank';
import PracticeArrangeImage from '../Practice/Components/ArrangeImage/PracticeArrangeImage';
import PracticeDragDrop from '../Practice/Components/DragDrop/PracticeDragDrop';
import { useTranslation } from 'react-i18next';
import type { AnswerV1 } from '@/utils/answerV1';
import type { SubmitOptions } from '../Practice/Corporate/types';
import { AnnouncerProvider } from '@/components/kit/Announcer';
import ContentUnavailable from '@/components/ui/ContentUnavailable';

// Corporate header side slots (handoff §4, v2.1) — see PracticeScreen.tsx
// for the full rationale; kept identical here so both screens' headers
// constrain the title the same way.
const LEFT_SLOT = 64;
const RIGHT_SLOT = 130;
const HEADER_SIDE_SLOT = Math.max(LEFT_SLOT, RIGHT_SLOT);

export default function QuizScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { isCorporate } = useDesign();
  const displayBold = useFont('bold', 'display');
  const navigation = useNavigation();
  const { width: windowWidth } = useWindowDimensions();
  const { isRail, isSidebar } = useNavShell();

  const dispatch = useAppDispatch();
  const { calculateResult } = useResult();
  const selectedModule = useAppSelector(getSelectedModule);
  const selectedLanguage = useAppSelector(getSelectedLanguage);
  const isKhmer = selectedLanguage === 'km';
  const selectedLesson = useAppSelector(getSelectedLesson);
  const userId = useAppSelector(getProfile)?.schooluserid ?? null;
  // A module (level) quiz opens this same screen, told apart by the route:
  // kind=level and the levelid (the URL survives a browser reload on web; the
  // selected unit covers a path that arrives without params). Its questions
  // are scored at the end only: nothing says right or wrong along the way.
  const params = useLocalSearchParams<{ kind?: string; levelid?: string }>();
  const selectedUnit = useAppSelector(getSelectedUnit);
  const isLevelQuiz = params.kind === 'level';
  const levelId = isLevelQuiz
    ? (typeof params.levelid === 'string' && params.levelid) ||
      selectedUnit?.levelid ||
      ''
    : '';
  const { fetch, saveResult, questions, status } = useQuiz(
    isLevelQuiz ? levelId : (selectedModule as LessonQuiz)?.lessonquizid ?? '',
    isLevelQuiz ? 'level' : 'lesson',
  );
  const [question, setQuestion] = useState(0);
  const currentQuestion = useMemo(
    () => questions[question],
    [questions, question],
  );

  const [{ isCorrect, isVisible, customMessages }, setModal] = useState<{
    isVisible: boolean;
    isCorrect: boolean;
    customMessages?: { correctMessage?: string; incorrectMessage?: string };
  }>({
    isVisible: false,
    isCorrect: false,
    customMessages: undefined,
  });

  const practiceRef = useRef<PracticeHandler>(null);
  const promptModalRef = useRef<ModalHandler>(null);

  const methods = useForm<{
    starttime: number;
    endtime?: number;
    result: Array<QuizQuestionResult | LevelQuizQuestionResult>;
  }>({
    defaultValues: {
      starttime: createTimeStamp(),
      endtime: undefined,
      result: [],
    },
  });

  useEffect(() => {
    const quizName = isLevelQuiz
      ? t('screen.level.moduleQuiz.chip')
      : (selectedModule as LessonQuiz)?.lessonquizname;
    navigation.setOptions({
      ...(isCorporate && quizName ? { title: quizName } : {}),
      headerLeft: () => <BackButton onPress={handleBackPress} />,
      // Android native-stack (react-native-screens) renders its own stock
      // back chevron alongside a custom headerLeft unless headerBackVisible
      // is explicitly turned off — see PracticeScreen.tsx for the full
      // root cause. Unconditional, same as there.
      headerBackVisible: false,
      headerTitleAlign: 'center',
      // Corporate child app bar (handoff §4, v2.1): centred title wraps to
      // up to two lines instead of truncating (kids keeps the stock header
      // untouched), plus a mono "N OF total" eyebrow on the right. The
      // title is wrapped in a max-width View so it can never grow into the
      // back button or the counter — see HEADER_SIDE_SLOT above.
      ...(isCorporate
        ? {
            headerTitle: () => (
              // On the tablet nav rail (or desktop sidebar), the header is
              // narrower than the window by that nav's fixed width, so subtract it too or the
              // title's max-width overshoots the header's actual space.
              <View
                style={{
                  maxWidth:
                    windowWidth -
                    (isSidebar
                      ? NAV_SIDEBAR_WIDTH
                      : isRail
                      ? NAV_RAIL_WIDTH
                      : 0) -
                    2 * HEADER_SIDE_SLOT,
                }}>
                <Text
                  numberOfLines={isKhmer ? 1 : 2}
                  ellipsizeMode="tail"
                  style={{
                    fontFamily: displayBold,
                    fontSize: theme.fontSizes.subtitle,
                    // See PracticeScreen.tsx: Khmer is capped to one line
                    // (with an end ellipsis) at a taller line-height rather
                    // than stretched to two, since the native Android
                    // header height is fixed and two Khmer lines risk
                    // clipping there.
                    lineHeight: isKhmer
                      ? theme.fontSizes.subtitle * 1.65
                      : undefined,
                    color: theme.colors.onBackground,
                    textAlign: 'center',
                  }}>
                  {quizName}
                </Text>
              </View>
            ),
            // No "N OF 0" while there are no questions (loading, offline
            // with nothing kept, or none to ask).
            headerRight: () =>
              questions.length === 0 ? null : (
              <EyebrowText
                testID="practice-progress-label"
                size={theme.fontSizes.eyebrow}
                color={theme.colors.primary}
                style={{ marginRight: theme.layouts.pageHorizontalPadding }}>
                {t('screen.practice.progressLabel', {
                  i: question + 1,
                  n: questions.length,
                })}
              </EyebrowText>
            ),
          }
        : {}),
    });
  }, [
    navigation,
    selectedModule,
    isLevelQuiz,
    isCorporate,
    question,
    questions.length,
    windowWidth,
    isRail,
    isSidebar,
    isKhmer,
  ]);

  useEffect(() => {
    if (isLevelQuiz) {
      if (levelId) fetch();
      return;
    }
    if (!selectedModule) return;
    fetch();
  }, [selectedModule, isLevelQuiz, levelId]);

  useEffect(() => {
    console.log('===== Current Question =====', currentQuestion);
  }, [currentQuestion]);

  const handleBackPress = () => {
    // Nothing to lose before a question is on screen (still loading, or no
    // questions to ask): leave at once. The exit prompt is only mounted with
    // a question, so asking it here did nothing and left the learner stuck.
    if (!promptModalRef.current) {
      handleGoBack();
      return;
    }
    promptModalRef.current.show(t('screen.practice.exitQuizMessage'));
  };

  const handleGoBack = () => {
    if (navigation.canGoBack()) {
      router.back();
    } else if (isLevelQuiz) {
      router.replace({
        pathname: '/home/levels',
        params: levelId ? { levelid: levelId } : undefined,
      });
    } else {
      const params = selectedLesson
        ? { lessonid: selectedLesson.lessonid }
        : undefined;
      router.replace({
        pathname: '/home/lessons',
        params,
      });
    }
  };

  const handleModalPress = async () => {
    setModal(val => ({ ...val, isVisible: false }));
    if (question < questions.length - 1) setQuestion(val => val + 1);
    else {
      const quizResult = {
        starttime: methods.getValues('starttime'),
        result: methods.getValues('result'),
        endtime: createTimeStamp(),
      } as QuizResult | LevelQuizResult;

      // Optimistic local status write, done whether the submit below lands
      // online or gets queued for later — the lessonquizid comes from the
      // currently selected module, not the server response. A module quiz
      // is keyed by its levelid, and keeps its score for the row.
      const lessonquizid = (selectedModule as LessonQuiz)?.lessonquizid;
      if (userId && isLevelQuiz && levelId) {
        const total = quizResult.result.length;
        const correct = quizResult.result.filter(r => r.iscorrect).length;
        const percentage = total ? (correct * 100) / total : 0;
        dispatch(
          ActivityProgressActions.markLocal({
            userId,
            activityId: levelId,
            ...localAttemptStatus(percentage),
          }),
        );
      } else if (userId && lessonquizid) {
        const total = quizResult.result.length;
        const correct = quizResult.result.filter(r => r.iscorrect).length;
        const percentage = total ? (correct * 100) / total : 0;
        const isDone = percentage >= PASS_PERCENTAGE;
        dispatch(
          ActivityProgressActions.markLocal({
            userId,
            activityId: lessonquizid,
            status: isDone ? 'done' : 'inProgress',
            // "Unsynced" (pending-results badge/styling) is derived purely
            // from status === 'done' plus the offline queue still holding a
            // result for this activity — see useActivityProgress.unsyncedFor.
          }),
        );
      }

      const { synced } = await saveResult(quizResult);
      await calculateResult(methods.getValues('result'));
      if (isLevelQuiz)
        router.replace({
          pathname: '/home/result',
          params: { kind: 'level', levelid: levelId },
        });
      else router.replace('/home/result');
      if (!synced)
        notifyResultQueued(
          t('screen.practice.resultQueuedTitle'),
          t('screen.practice.resultQueuedMessage'),
        );
    }
  };

  const handleSubmitPress = async (
    tries: number,
    isCorrect: boolean,
    isShowingAnswer?: boolean,
    answer?: AnswerV1 | null,
    options?: SubmitOptions,
  ) => {
    const result = isLevelQuiz
      ? toLevelQuizQuestionResult(
          isCorrect,
          currentQuestion as LevelQuizResource,
          answer,
        )
      : toQuizQuestionResult(
          isCorrect,
          currentQuestion as LessonQuizResource,
          answer,
        );
    const currentResults = methods.getValues('result');
    methods.setValue('result', [...currentResults, result]);
    const fb = currentQuestion?.question?.questionobject?.questionfeedback;
    const customMessages =
      fb && (fb.correctmessage || fb.incorrectmessage)
        ? {
            correctMessage: fb.correctmessage || undefined,
            incorrectMessage: fb.incorrectmessage || undefined,
          }
        : undefined;
    setModal(val => ({
      isCorrect,
      // An inline result (corporate question shell) replaces the popup; the
      // renderer calls onContinue for the popup's button instead.
      isVisible: !options?.inlineResult,
      customMessages,
    }));
    console.log('Cur Result: ', methods.getValues('result'));
    // A renderer that is not the corporate shell (it would have waited for
    // the popup's button) is moved on here instead, which closes the popup
    // before it is drawn, so a module quiz never pauses on a right or wrong.
    // The shell moves on by itself (scoreAtEnd).
    if (isLevelQuiz && !options?.inlineResult) handleContinue();
  };

  const handleRetryPress = () => {
    if (!practiceRef.current) return;
  };

  // PracticeContent memoises the renderer; hand it a stable function that
  // always runs the current handleModalPress (see PracticeScreen).
  const modalPressRef = useRef(handleModalPress);
  modalPressRef.current = handleModalPress;
  const handleContinue = useCallback(() => {
    void modalPressRef.current();
  }, []);

  if (_.isEmpty(currentQuestion)) {
    if (status === 'needsConnection' || status === 'unavailable') {
      return (
        <ContentUnavailable
          reason={status}
          messagePrefix="screen.quiz"
          testIDPrefix="quiz-unavailable"
          onBack={handleGoBack}
        />
      );
    }
    if (isCorporate) {
      return (
        <View
          style={{
            flex: 1,
            backgroundColor: theme.colors.background,
            justifyContent: 'center',
            alignItems: 'center',
          }}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      );
    }
    return <DefaultBackgroundImage />;
  }

  return (
    // One announcer per screen: the corporate result strip speaks through it.
    <AnnouncerProvider>
      <LayoutScrollView backgroundColor={theme.colors.background}>
        {isCorporate && (
          <ProgressBar
            testID="practice-progress-track"
            variant="quiz"
            progress={
              questions.length > 0 ? (question + 1) / questions.length : 0
            }
          />
        )}
        <PracticeContent
          ref={practiceRef}
          question={currentQuestion.question}
          currentQuestionIndex={question + 1}
          maxQuestion={questions.length}
          onSubmit={handleSubmitPress}
          onRetry={handleRetryPress}
          // Quiz is scored, not retried — no Retry equivalent exists here
          // (handleRetryPress above is a no-op stub), so hide the pill.
          hideRetry
          mode="quiz"
          onContinue={handleContinue}
          scoreAtEnd={isLevelQuiz}
        />
        <ResultPopUpModal
          isVisible={isVisible}
          isCorrect={isCorrect}
          customMessages={customMessages}
          onPress={handleModalPress}
        />
        <GenericModal
          ref={promptModalRef}
          type="prompt"
          onCancel={() => {
            promptModalRef.current?.hide();
          }}
          onConfirm={handleGoBack}
        />
      </LayoutScrollView>
    </AnnouncerProvider>
  );
}
