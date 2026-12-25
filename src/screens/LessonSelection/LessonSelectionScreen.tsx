import {
  AppButton,
  Column,
  DefaultBackgroundImage,
  H4,
  LayoutScrollView,
  LessonStepRow,
  Row,
} from '@/components';
import {
  Redirect,
  router,
  useLocalSearchParams,
  useNavigation,
} from 'expo-router';
import { useEffect, useMemo } from 'react';
import ContentUnavailable from '@/components/ui/ContentUnavailable';
import { goBackOrHome } from '@/screens/goBackOrHome';
import { ScrollView, Text, View } from 'react-native';
import { useTheme } from 'styled-components/native';
import LessonItem from './components/LessonItem';
import {
  useActivityProgress,
  useDesign,
  useFont,
  useLesson,
  useQuizPrefetch,
  useTypeRole,
} from '@/services';
import { useAppSelector } from '@/redux';
import {
  getSelectedCourse,
  getSelectedLanguage,
  getSelectedLesson,
  getSelectedUnit,
} from '@/redux/slices';
import { LessonLearning, LessonPractice, LessonQuiz } from '@/models';
import _ from 'lodash';
import { useTranslation } from 'react-i18next';
import { getRemoteResourceUrl } from '@/utils';
import { isLearningItemSupported } from '@/constants/LearningItems';
import { ActivityType, lessonPlan } from './lessonPlan';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const routers = {
  learning: 'home/lessons/1',
  practice: 'home/practices/1',
  quiz: 'home/quizzes/1',
};

export default function LessonSelectionScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { isCorporate } = useDesign();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const params = useLocalSearchParams<{ lessonid?: string }>();
  const selectedLesson = useAppSelector(getSelectedLesson);
  const selectedCourse = useAppSelector(getSelectedCourse);
  const selectedUnit = useAppSelector(getSelectedUnit);
  // The URL param survives a browser reload on web; the redux selection covers
  // native, where navigate() is not always given params by older code paths.
  const lessonId =
    (typeof params.lessonid === 'string' && params.lessonid) ||
    selectedLesson?.lessonid ||
    '';
  const { fetch, clear, selectModule, lesson, unavailable } =
    useLesson(lessonId);
  // Keep this lesson's quizzes on the device while online, so they still
  // open if the connection drops (quietly, once per focus).
  useQuizPrefetch(
    'practice',
    (lesson?.lessonpractices ?? []).map(p => p.lessonpracticeid),
  );
  useQuizPrefetch(
    'lesson',
    (lesson?.lessonquizzes ?? []).map(q => q.lessonquizid),
  );
  const { statusFor, questionCountFor, unsyncedFor } =
    useActivityProgress(lessonId);
  const chipFontFamily = useFont('normal', 'body');
  const bodyFontFamily = useFont('normal', 'body');
  // design v2.1 Khmer type scale roles.
  // The lesson's own title is content text: its language may differ from the
  // interface's (bilingual content).
  const lessonNameLanguage = lesson?.textLanguage?.lessonname;
  const screenTitleType = useTypeRole('screenTitle', lessonNameLanguage);
  const cardTitleType = useTypeRole('cardTitle', lessonNameLanguage);
  const bodyType = useTypeRole('body');
  const isKhmer = useAppSelector(getSelectedLanguage) === 'km';
  // Lesson chip: Khmer floor — never below 13px.
  const chipFontSize = isKhmer ? 13 : 12;
  const chipLineHeight = isKhmer ? 20 : undefined;

  /**
   * `type` is what decides which renderer runs. It has to be a stable key rather
   * than `title`, which is translated: in Khmer `t('screen.lesson.learningTitle')`
   * is 'សិក្សា', so comparing it against the literal 'Learning' was never true and
   * every activity list rendered empty. The lesson still arrived from the API with
   * its learnings, practices and quizzes; the screen just dropped them.
   */
  const sectionData = useMemo(() => {
    if (_.isEmpty(lesson)) return [];
    return [
      {
        type: 'learning' as const,
        title: t('screen.lesson.learningTitle'),
        data: lesson.lessonlearnings,
      },
      {
        type: 'practice' as const,
        title: t('screen.lesson.practiceTitle'),
        data: lesson.lessonpractices,
      },
      {
        type: 'quiz' as const,
        title: t('screen.lesson.quizTitle'),
        data: lesson.lessonquizzes,
      },
    ];
  }, [lesson, t]);

  useEffect(() => {
    navigation.setOptions({ title: t('screen.lesson.header') });
  }, []);

  useEffect(() => {
    if (!lessonId) return;
    fetch();

    return () => {
      clear();
    };
  }, [lessonId]);

  const handleItemPress = async (
    mod: LessonLearning | LessonPractice | LessonQuiz,
    type: ActivityType,
  ) => {
    // await dispatch(SelectionActions.selectModule(mod));
    await selectModule(mod);
    router.navigate(routers[type]);
  };

  const renderSection = ({
    section,
  }: {
    section: {
      type: ActivityType;
      title: string;
      data: LessonLearning[] | LessonPractice[] | LessonQuiz[];
    };
  }) => {
    return (
      <Column paddingLeft={theme.layouts.large}>
        <H4 alignSelf="flex-start" fontWeight="semi">
          {section.title}
        </H4>
        <Row style={{ flexWrap: 'wrap' }}>
          {section.type === 'learning' &&
            _.map(section.data, d => {
              return renderLessonLearning(d as LessonLearning);
            })}
          {section.type === 'practice' &&
            _.map(section.data, d => {
              return renderLessonPractice(d as LessonPractice);
            })}
          {section.type === 'quiz' &&
            _.map(section.data, d => {
              return renderLessonQuiz(d as LessonQuiz);
            })}
        </Row>
      </Column>
    );
  };

  const renderLessonLearning = (ll: LessonLearning) => {
    // A type this build cannot render (learning-item types, design note §4)
    // shows the notice in place of the duration and cannot be opened.
    const unsupported = !isLearningItemSupported(ll);
    return (
      <LessonItem
        key={ll.lessonlearningid}
        description={unsupported ? t('screen.lesson.unsupportedItem') : '3mn'}
        title={ll.lessonlearningname}
        disabled={unsupported}
        onPress={() => handleItemPress(ll, 'learning')}
      />
    );
  };

  const renderLessonPractice = (lp: LessonPractice) => {
    return (
      <LessonItem
        key={lp.lessonpracticeid}
        description="3mn"
        title={lp.lessonpracticename}
        onPress={() => handleItemPress(lp, 'practice')}
      />
    );
  };

  const renderLessonQuiz = (lq: LessonQuiz) => {
    return (
      <LessonItem
        key={lq.lessonquizid}
        description="3mn"
        title={lq.lessonquizname}
        onPress={() => handleItemPress(lq, 'quiz')}
      />
    );
  };

  const renderLessonSection = () => {
    return (
      <Column paddingLeft={theme.layouts.large}>
        <H4 alignSelf="flex-start" fontWeight="semi">
          {t('screen.lesson.learningTitle')}
        </H4>
        <Row
          style={{
            width: '100%',
            flexWrap: 'wrap',
          }}>
          {_.map(
            _.sortBy(lesson?.lessonlearnings, 'lessonlearningorder'),
            d => {
              return renderLessonLearning(d as LessonLearning);
            },
          )}
        </Row>
      </Column>
    );
  };

  const renderPracticeSection = () => {
    return (
      <Column paddingLeft={theme.layouts.large}>
        <H4 alignSelf="flex-start" fontWeight="semi">
          {t('screen.lesson.practiceTitle')}
        </H4>
        <Row
          style={{
            width: '100%',
            flexWrap: 'wrap',
          }}>
          {_.map(
            _.sortBy(lesson?.lessonpractices, 'lessonpracticeorder'),
            d => {
              return renderLessonPractice(d as LessonPractice);
            },
          )}
        </Row>
      </Column>
    );
  };

  const renderQuizSection = () => {
    return (
      <Column paddingLeft={theme.layouts.large}>
        <H4 alignSelf="flex-start" fontWeight="semi">
          {t('screen.lesson.quizTitle')}
        </H4>
        <Row
          style={{
            width: '100%',
            flexWrap: 'wrap',
          }}>
          {_.map(
            _.sortBy(lesson?.lessonquizzes, 'lessonquizorder'),
            d => {
              return renderLessonQuiz(d as LessonQuiz);
            },
          )}
        </Row>
      </Column>
    );
  };

  if (!lessonId) return <Redirect href="/home/subjects" />;

  if (_.isEmpty(lesson) && unavailable)
    return (
      <ContentUnavailable
        reason={unavailable}
        onBack={() => goBackOrHome(navigation)}
        onRetry={() => fetch()}
      />
    );

  if (_.isEmpty(lesson))
    return isCorporate ? (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }} />
    ) : (
      <DefaultBackgroundImage />
    );

  if (isCorporate) {
    // Corporate Lesson screen, v2.1 §3b: one "In this lesson" list in
    // hierarchy order (all learnings, then practices, then quizzes), not
    // three sectioned lists — see LessonStepRow. Status per row (and
    // per-item progress for learnings) comes from the activityProgress
    // store, kept fresh by useActivityProgress (fetched on mount + focus,
    // merged offline-safe). The lesson-detail fetch's own
    // studentlearningprogress is dead for this purpose — it's never
    // returned by fetchChapters — so it isn't read here.
    // The rules (order, next step, the words for each step) are lessonPlan's,
    // shared with the kids screen.
    const {
      steps,
      next: nextStep,
      counts,
    } = lessonPlan(lesson, { t, statusFor, questionCountFor, unsyncedFor });

    const lessonImageUrl = getRemoteResourceUrl(
      `lesson-${lesson.lessonid}.jpg`,
    );

    // Header meta: "Grade · Level · N videos · N practices · N quizzes",
    // omitting zero-count parts. Grade/level come from the persisted
    // selection, not the lesson response.
    const metaParts = [
      selectedCourse?.gradename,
      selectedUnit?.levelname,
      ...counts,
    ].filter((part): part is string => !!part);

    return (
      <LayoutScrollView backgroundColor={theme.colors.background}>
        <ScrollView
          style={{ flex: 1, width: '100%' }}
          contentContainerStyle={{ alignItems: 'center' }}>
          <View
            style={{
              width: '100%',
              maxWidth: 1024,
              paddingHorizontal: theme.layouts.pageHorizontalPadding,
              paddingTop: theme.layouts.pageVerticalPadding,
              gap: 14,
            }}>
            <View style={{ flexDirection: 'row' }}>
              <View
                style={{
                  minHeight: 24,
                  borderRadius: theme.radii.pill,
                  backgroundColor: theme.colors.lessonChip,
                  paddingHorizontal: 10,
                  paddingVertical: 2,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Text
                  style={{
                    fontFamily: chipFontFamily,
                    fontSize: chipFontSize,
                    lineHeight: chipLineHeight,
                    color: theme.colors.onPrimary,
                  }}>
                  {t('screen.level.lessonChip', { n: lesson.lessonorder ?? '·' })}
                </Text>
              </View>
            </View>
            <Text
              style={{
                fontFamily: screenTitleType.fontFamily,
                fontSize: screenTitleType.fontSize,
                lineHeight: screenTitleType.lineHeight,
                color: theme.colors.onBackground,
              }}>
              {lesson.lessonname}
            </Text>
            {metaParts.length > 0 && (
              <Text
                style={{
                  fontFamily: bodyFontFamily,
                  fontSize: bodyType.fontSize,
                  lineHeight: bodyType.lineHeight,
                  color: theme.colors.onSurfaceVariant,
                }}>
                {metaParts.join(' · ')}
              </Text>
            )}
            <Text
              style={{
                fontFamily: cardTitleType.fontFamily,
                fontSize: cardTitleType.fontSize,
                lineHeight: cardTitleType.lineHeight,
                color: theme.colors.onBackground,
                marginTop: 10,
              }}>
              {t('screen.lesson.inThisLesson')}
            </Text>
            <View style={{ gap: 10, paddingBottom: 12 }}>
              {steps.map(step => (
                <LessonStepRow
                  key={step.id}
                  testID={`activity-row-${step.type}-${step.id}`}
                  type={step.type}
                  eyebrow={step.eyebrow}
                  title={step.title}
                  titleLanguage={
                    step.type === 'learning' ? step.nameLanguage : undefined
                  }
                  statusText={step.statusText}
                  status={step.status}
                  isNext={step.isNext}
                  ctaLabel={step.ctaLabel}
                  unsynced={step.unsynced}
                  unsupported={step.unsupported}
                  imageSource={
                    step.type === 'learning' && lessonImageUrl
                      ? { uri: lessonImageUrl }
                      : undefined
                  }
                  // No onPress for an unsupported item: the row is not openable.
                  onPress={
                    step.unsupported
                      ? undefined
                      : () => handleItemPress(step.item, step.type)
                  }
                  accessibilityLabel={step.spokenAs(step.title)}
                  accessibilityHint={
                    step.isNext ? t('screen.level.upNextHint') : undefined
                  }
                />
              ))}
            </View>
          </View>
        </ScrollView>
        {nextStep && (
          <View
            style={{
              width: '100%',
              paddingHorizontal: theme.layouts.pageHorizontalPadding,
              paddingTop: 12,
              paddingBottom: Math.max(insets.bottom, theme.layouts.pageVerticalPadding),
              borderTopWidth: 1,
              borderTopColor: theme.colors.divider,
              alignItems: 'center',
            }}>
            <View style={{ width: '100%', maxWidth: 1024 }}>
              <AppButton
                size="lg"
                label={nextStep.footerLabel}
                fullWidth
                onPress={() => handleItemPress(nextStep.item, nextStep.type)}
              />
            </View>
          </View>
        )}
      </LayoutScrollView>
    );
  }

  console.log(sectionData);
  return (
    <LayoutScrollView backgroundColor={theme.colors.surface}>
      <DefaultBackgroundImage />
      {/* <SectionList
        style={{ flex: 1, width: '100%' }}
        sections={sectionData}
        keyExtractor={KeyExtractorHelper}
        renderSectionHeader={renderSection}
        initialNumToRender={3}
        renderItem={() => <SizedBox width={0} height={0} />}
      /> */}
      <ScrollView style={{ flex: 1, width: '100%' }}>
        {renderLessonSection()}
        {renderPracticeSection()}
        {renderQuizSection()}
      </ScrollView>
    </LayoutScrollView>
  );
}
