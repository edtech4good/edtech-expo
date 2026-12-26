import {
  AppButton,
  DefaultBackgroundImage,
  LayoutScrollView,
  LessonStepRow,
} from '@/components';
import {
  Redirect,
  router,
  useLocalSearchParams,
  useNavigation,
} from 'expo-router';
import { useEffect } from 'react';
import ContentUnavailable from '@/components/ui/ContentUnavailable';
import { goBackOrHome } from '@/screens/goBackOrHome';
import { LEARNER_ROUTES, useLearnerRoutes } from '@/screens/learnerRoutes';
import Leave from '@/screens/Leave';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { useTheme } from 'styled-components/native';
import LessonItem from './components/LessonItem';
import KidsFooter from '@/screens/LevelSelection/Components/KidsFooter';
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
import { ActivityType, lessonPlan } from './lessonPlan';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function LessonSelectionScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { isCorporate } = useDesign();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const routes = useLearnerRoutes();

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
  // The kids screen's lesson number line and group titles (interface words).
  const captionType = useTypeRole('caption');
  const groupTitleType = useTypeRole('cardTitle');
  const isKhmer = useAppSelector(getSelectedLanguage) === 'km';
  // Lesson chip: Khmer floor — never below 13px.
  const chipFontSize = isKhmer ? 13 : 12;
  const chipLineHeight = isKhmer ? 20 : undefined;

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
    router.navigate(routes[type]);
  };

  // Shown from elsewhere there is no home to go to, and a drawer's navigator
  // does not do the replace a redirect asks for.
  if (!lessonId)
    return routes.leave ? (
      <Leave leave={routes.leave} />
    ) : (
      <Redirect href={routes.home ?? LEARNER_ROUTES.home!} />
    );

  if (_.isEmpty(lesson) && unavailable)
    return (
      <ContentUnavailable
        reason={unavailable}
        onBack={() => goBackOrHome(navigation, routes.leave)}
        onRetry={() => fetch()}
      />
    );

  if (_.isEmpty(lesson))
    return isCorporate ? (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }} />
    ) : (
      // Loading for the first time: the module screen's small spinner.
      <LayoutScrollView backgroundColor={theme.colors.surface}>
        <DefaultBackgroundImage />
        <View
          testID="lesson-loading"
          style={{ width: '100%', padding: theme.layouts.large }}>
          <ActivityIndicator size="small" color={theme.colors.primary} />
        </View>
      </LayoutScrollView>
    );

  // The rules (order, next step, the words for each step) are lessonPlan's,
  // the same for both designs.
  const {
    steps,
    next: nextStep,
    counts,
  } = lessonPlan(lesson, { t, statusFor, questionCountFor, unsyncedFor });
  const lessonImageUrl = getRemoteResourceUrl(`lesson-${lesson.lessonid}.jpg`);

  if (isCorporate) {
    // Corporate Lesson screen, v2.1 §3b: one "In this lesson" list in
    // hierarchy order (all learnings, then practices, then quizzes), not
    // three sectioned lists — see LessonStepRow. Status per row (and
    // per-item progress for learnings) comes from the activityProgress
    // store, kept fresh by useActivityProgress (fetched on mount + focus,
    // merged offline-safe). The lesson-detail fetch's own
    // studentlearningprogress is dead for this purpose — it's never
    // returned by fetchChapters — so it isn't read here.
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

  // Kids Lesson screen: the lesson's name and what it holds, then its
  // learnings, practices and quizzes as three groups of cards, and the one
  // button that starts what comes next.
  const groups: Array<[ActivityType, string]> = [
    ['learning', 'screen.lesson.learningTitle'],
    ['practice', 'screen.lesson.practiceTitle'],
    ['quiz', 'screen.lesson.quizTitle'],
  ];

  return (
    <LayoutScrollView backgroundColor={theme.colors.surface}>
      <DefaultBackgroundImage />
      <ScrollView style={{ flex: 1, width: '100%' }}>
        {/* Full width, so it lines up with the group titles and cards. */}
        <View
          style={{
            padding: theme.layouts.large,
            gap: theme.layouts.small,
          }}>
          <Text
            style={{
              fontFamily: chipFontFamily,
              fontSize: captionType.fontSize,
              lineHeight: captionType.lineHeight,
              color: theme.colors.onSurface,
            }}>
            {t('screen.level.lessonChip', { n: lesson.lessonorder ?? '·' })}
          </Text>
          <Text
            accessibilityRole="header"
            style={{
              fontFamily: screenTitleType.fontFamily,
              fontSize: screenTitleType.fontSize,
              lineHeight: screenTitleType.lineHeight,
              color: theme.colors.onSurface,
            }}>
            {lesson.lessonname}
          </Text>
          {counts.length > 0 && (
            <Text
              style={{
                fontFamily: bodyFontFamily,
                fontSize: bodyType.fontSize,
                lineHeight: bodyType.lineHeight,
                color: theme.colors.onSurface,
              }}>
              {counts.join(' · ')}
            </Text>
          )}
        </View>
        {groups.map(([type, titleKey]) => {
          const items = steps.filter(step => step.type === type);
          // A group with nothing in it is not drawn at all.
          if (items.length === 0) return null;
          return (
            <View key={type}>
              <Text
                accessibilityRole="header"
                style={{
                  fontFamily: groupTitleType.fontFamily,
                  fontSize: groupTitleType.fontSize,
                  lineHeight: groupTitleType.lineHeight,
                  color: theme.colors.onSurface,
                  paddingHorizontal: theme.layouts.large,
                  marginBottom: theme.layouts.small,
                }}>
                {t(titleKey)}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {items.map(step => (
                  <LessonItem
                    key={step.id}
                    step={step}
                    picture={
                      lessonImageUrl ? { uri: lessonImageUrl } : undefined
                    }
                    upNextHint={t('screen.level.upNextHint')}
                    onPress={() => handleItemPress(step.item, step.type)}
                  />
                ))}
              </View>
            </View>
          );
        })}
      </ScrollView>
      {nextStep && (
        <KidsFooter
          label={nextStep.footerLabel}
          onPress={() => handleItemPress(nextStep.item, nextStep.type)}
        />
      )}
    </LayoutScrollView>
  );
}
