import { Images } from '@/assets';
import {
  AppButton,
  DefaultBackgroundImage,
  LayoutScrollView,
  LessonRow,
  ProgressBar,
  ProgressCard,
} from '@/components';
import useKidsGrid from '@/components/useKidsGrid';
import { useCallback, useEffect, useRef, useState } from 'react';
import ContentUnavailable from '@/components/ui/ContentUnavailable';
import { goBackOrHome } from '@/screens/goBackOrHome';
import { useTheme } from 'styled-components/native';
import {
  DashboardCardColors,
  LessonPictures,
  ProgressCardColors,
} from '@/constants';
import {
  ActivityIndicator,
  FlatList,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { KeyExtractorHelper, getRemoteResourceUrl } from '@/utils';
import {
  useAwardsOverview,
  useDesign,
  useFont,
  useTypeRole,
} from '@/services';
import {
  certificateOnLevel,
  overviewNeedsRecognition,
} from '@/screens/MyProgress/awards/awardsLogic';
import {
  Redirect,
  router,
  useFocusEffect,
  useLocalSearchParams,
  useNavigation,
} from 'expo-router';
import {
  useLevel,
  useLevelHeader,
  useLevelSteps,
  useQuizPrefetch,
} from '@/services';
import { useAppSelector } from '@/redux';
import { getSelectedLanguage, getSelectedUnit } from '@/redux/slices';
import { Lesson } from '@/models';
import { useTranslation } from 'react-i18next';
import { TierChip } from '@/components/ui';
import { DECORATIVE_IMAGE } from '@/components/ui/a11yHidden';
import { describeSteps } from '@/components/ui/LessonStepDots';
import { cardLabel } from '@/components/cardLabel';
import KidsFooter from './Components/KidsFooter';
import { MODULE_QUIZ_KEYS } from './moduleQuiz';
import { levelPlan } from './levelPlan';

const LessonRowSpacer = () => <View style={{ height: 10 }} />;

export default function LevelSelectionScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { isCorporate } = useDesign();
  const bodyFontSemi = useFont('semi', 'body');
  // design v2.1 Khmer type scale roles.
  const isKhmer = useAppSelector(getSelectedLanguage) === 'km';
  // Chip/progress micro-labels: Khmer floor — never below 13px.
  const microFontSize = isKhmer ? 13 : 12;
  const microLineHeight = isKhmer ? 20 : undefined;
  const navigation = useNavigation();
  const params = useLocalSearchParams<{ levelid?: string; from?: string }>();
  const selectedUnit = useAppSelector(getSelectedUnit);
  // The URL param survives a browser reload on web; the redux selection covers
  // native, where navigate() is not always given params by older code paths.
  const levelId =
    (typeof params.levelid === 'string' && params.levelid) ||
    selectedUnit?.levelid ||
    '';
  const { fetch, clear, selectLesson, lessons, lessonsLoadedFor, unavailable } =
    useLevel(levelId);
  // The certificate wording follows the level's curriculum recognition
  // setting. Read from the cached awards overview, which useAwardsOverview
  // fetches in the background when nothing is cached and the design shows
  // awards; unknown reads as the plain count.
  const { overview: awardsOverview, refresh: refreshAwards } =
    useAwardsOverview({ onlyIfMissing: true });
  // An overview cached before the server sent recognition is refreshed once
  // per mount, in the background.
  const refreshedAwardsRef = useRef(false);
  useEffect(() => {
    if (refreshedAwardsRef.current) return;
    if (!overviewNeedsRecognition(awardsOverview)) return;
    refreshedAwardsRef.current = true;
    refreshAwards();
  }, [awardsOverview]);
  const {
    unit: headerUnit,
    gradeName: headerGradeName,
    gradeNameLanguage: headerGradeNameLanguage,
  } = useLevelHeader(levelId, true);
  // The header's level name and description are content text: their language
  // may differ from the interface's (bilingual content).
  const screenTitleType = useTypeRole(
    'screenTitle',
    headerUnit?.textLanguage?.levelname,
  );
  const bodyType = useTypeRole('body', headerUnit?.textLanguage?.leveldescription);
  // The same role for the interface's own words (the lesson count).
  const uiBodyType = useTypeRole('body');
  const levelDescriptionFont = useFont('normal', 'body', headerUnit?.textLanguage?.leveldescription);
  // Real per-step dots (§ new lesson/level/:levelid/steps endpoint), with a
  // per-lesson fallback to the coarse `approximateSteps` guess in
  // levelPlan.ts when that lesson's structure hasn't been cached yet (first load offline,
  // before any fetch has succeeded).
  const { stepsFor, lessonQuizUnsyncedFor, moduleQuiz } = useLevelSteps(levelId);
  // Keep the module quiz on the device while online (quietly, once per
  // focus), so it still opens if the connection drops.
  useQuizPrefetch('level', moduleQuiz && levelId ? [levelId] : []);

  const numOfColumn = useKidsGrid('progress').columns;
  // Tracks whether the remote hero image failed to load, so we can fall
  // back to the static asset. Declared unconditionally alongside the other
  // hooks — this screen has an early `if (!levelId) return <Redirect …>`
  // below, and hooks must never run conditionally.
  const [heroLoadFailed, setHeroLoadFailed] = useState(false);

  useEffect(() => {
    navigation.setOptions({ title: t('screen.level.header') });
  }, []);

  // Library isn't part of the "home" drill-down Stack, so a level opened
  // from it (Library card → this screen, see LibraryScreen's `from:
  // 'library'` param) has no back-stack entry that points at Library.
  // home/_layout.tsx's `levels` Stack.Screen options are a function of the
  // route and handle the header back button for both cases (library vs.
  // normal drill-down) — see that file for why. This screen only needs to
  // handle *hardware* back / swipe-back, which bypasses the header
  // entirely: when opened `from: 'library'`, intercept a back/pop action
  // and redirect to /library instead of letting it pop into whatever the
  // Home stack happens to hold underneath (see the same reasoning as the
  // header override in home/_layout.tsx). Forward navigation (e.g. into a
  // lesson) is a PUSH, not a removal, so it never reaches this listener.
  useEffect(() => {
    if (params.from !== 'library') return;
    return navigation.addListener('beforeRemove', e => {
      if (
        e.data.action.type !== 'POP' &&
        e.data.action.type !== 'GO_BACK'
      ) {
        return;
      }
      e.preventDefault();
      router.navigate('/library');
    });
  }, [navigation, params.from]);

  useEffect(() => {
    if (!levelId) return;
    setHeroLoadFailed(false);
    return () => {
      clear();
    };
  }, [levelId]);

  // Reload the lesson list every time this screen regains focus (e.g.
  // returning from a quiz), not only on first mount — otherwise a lesson
  // just completed still shows its stale pre-quiz state. Deliberately does
  // not clear the list on blur, which would blank the screen while the
  // refetch is in flight when the user comes back.
  useFocusEffect(
    useCallback(() => {
      if (!levelId) return;
      let active = true;
      fetch(() => active);
      return () => {
        active = false;
      };
    }, [levelId]),
  );

  const handleItemPress = async (lesson: Lesson) => {
    await selectLesson(lesson);
    router.navigate({
      pathname: '/home/lessons',
      params: { lessonid: lesson.lessonid },
    });
  };

  // The module quiz opens in the lesson quiz's own screen, told by the
  // route which kind it is (the URL survives a browser reload on web).
  const handleModuleQuizPress = () => {
    router.navigate({
      pathname: '/home/quizzes/1',
      params: { kind: 'level', levelid: levelId },
    });
  };

  if (!levelId) return <Redirect href="/home/subjects" />;

  // This module's lessons are not saved and cannot be fetched: a message
  // instead of an empty list.
  if (unavailable)
    return (
      <ContentUnavailable
        reason={unavailable}
        onBack={() => goBackOrHome(navigation)}
        onRetry={() => fetch()}
      />
    );

  const sortedLessons = [...lessons].sort(
    (a, b) => (a.lessonorder ?? 0) - (b.lessonorder ?? 0),
  );
  const lessonsKnown = !!levelId && lessonsLoadedFor === levelId;
  // The rules (statuses, counts, next step, quiz row, footer) are
  // levelPlan's, the same for both designs.
  const plan = levelPlan({
    lessons: sortedLessons,
    stepsFor,
    moduleQuiz,
    lessonsKnown,
  });
  const {
    doneCount,
    percent: levelProgress,
    nextStep,
    upNext,
    quizRow,
    footer,
  } = plan;

  if (isCorporate) {
    // Corporate Level Detail per the handoff (§3 phone / §7 tablet): hero,
    // chip row, title, level progress, lesson rows with status icon + step
    // dots, sticky Start/Continue footer. No locked state on purpose —
    // the product has no lesson gating today.
    // A broken remote image would blank the illustration that today always
    // shows, so (unlike the curriculum cards) this needs an explicit
    // runtime fallback: try the remote asset, and drop back to the bundled
    // one on load failure or when no remote URL is resolvable at all. The
    // handoff (§3) shrank this from a 220px photo hero to a 110px inset
    // illustration, but the image source itself is unchanged.
    const remoteHeroUrl = getRemoteResourceUrl(`level-${levelId}.jpg`);
    const illustrationSource =
      remoteHeroUrl && !heroLoadFailed
        ? { uri: remoteHeroUrl }
        : Images.CorporateCourseHero;

    // v2 §3: grey category chip + lessonChip-colored "Grade · Level" chip,
    // both H24/12px — the shared `Chip` component is H32/36 and colors its
    // active state with `primary`, so these are the handoff's small pill
    // built directly (matches the "Lesson N" chip on LessonRow).
    const detailHeader = (
      <View style={{ paddingBottom: theme.layouts.pageVerticalPadding }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {headerGradeName != null && (
            <TierChip
              label={headerGradeName}
              backgroundColor={theme.colors.surfaceVariant}
              color={theme.colors.onSurface}
              textLanguage={headerGradeNameLanguage}
            />
          )}
          {headerUnit?.levelname != null && (
            <TierChip
              label={headerUnit.levelname}
              backgroundColor={theme.colors.lessonChip}
              color={theme.colors.onPrimary}
              textLanguage={headerUnit.textLanguage?.levelname}
            />
          )}
        </View>
        {/* Header-section spacing per the review pass: 14 between sections
            (chip row → title, description → illustration, illustration →
            progress), not the shared 12px SizedBox.Medium — scoped here so
            other SizedBox.Medium consumers are untouched. */}
        <View style={{ height: 14 }} />
        <Text
          accessibilityRole="header"
          style={{
            fontFamily: screenTitleType.fontFamily,
            fontSize: screenTitleType.fontSize,
            lineHeight: screenTitleType.lineHeight,
            color: theme.colors.onBackground,
          }}>
          {headerUnit?.levelname ?? ''}
        </Text>
        {headerUnit?.leveldescription ? (
          <View style={{ marginTop: 14 }}>
            <Text
              style={{
                fontFamily: levelDescriptionFont,
                fontSize: bodyType.fontSize,
                lineHeight: bodyType.lineHeight,
                color: theme.colors.onSurface,
              }}>
              {headerUnit.leveldescription}
            </Text>
          </View>
        ) : null}
        <View style={{ height: 14 }} />
        <Image
          {...DECORATIVE_IMAGE}
          source={illustrationSource}
          onError={() => setHeroLoadFailed(true)}
          contentFit="cover"
          contentPosition="top"
          style={{
            width: '100%',
            height: 110,
            borderRadius: theme.radii.card,
          }}
        />
        <View style={{ height: 14 }} />
        {lessonsKnown ? (
          <>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                marginBottom: 8,
              }}>
              <Text
                style={{
                  fontFamily: bodyFontSemi,
                  fontSize: microFontSize,
                  lineHeight: microLineHeight,
                  color: theme.colors.onSurface,
                }}>
                {t(
                  certificateOnLevel(awardsOverview, { levelId })
                    ? 'screen.level.progressWithCertificate'
                    : 'screen.library.lessonsProgress',
                  {
                    done: doneCount,
                    total: sortedLessons.length,
                  },
                )}
              </Text>
              <Text
                style={{
                  fontFamily: bodyFontSemi,
                  fontSize: microFontSize,
                  lineHeight: microLineHeight,
                  color: theme.colors.onSurface,
                }}>
                {`${levelProgress}%`}
              </Text>
            </View>
            <ProgressBar progress={levelProgress / 100} height={6} />
          </>
        ) : (
          // The lessons are not known yet (first open, still loading): no
          // "0 of 0 lessons" and no empty bar, the spinner the other screens
          // use while they wait.
          <View testID="level-lessons-loading" style={{ paddingVertical: 8 }}>
            <ActivityIndicator size="small" color={theme.colors.primary} />
          </View>
        )}
      </View>
    );

    return (
      <LayoutScrollView backgroundColor={theme.colors.background}>
        <View style={{ flex: 1, width: '100%', maxWidth: 1024 }}>
          <FlatList
            style={{ flex: 1, width: '100%' }}
            contentContainerStyle={{
              paddingHorizontal: theme.layouts.pageHorizontalPadding,
              paddingTop: theme.layouts.pageVerticalPadding,
              paddingBottom: theme.layouts.pageVerticalPadding,
            }}
            data={plan.lessons}
            ListHeaderComponent={detailHeader}
            ListFooterComponent={
              quizRow && lessonsKnown ? (
                <View
                  style={{ paddingTop: plan.lessons.length > 0 ? 10 : 0 }}>
                  <LessonRow
                    chipLabel={t(MODULE_QUIZ_KEYS.chip)}
                    title={t(quizRow.countText.key, quizRow.countText.params)}
                    status={quizRow.status}
                    isNext={quizRow.isNext}
                    ctaLabel={quizRow.ctaKey ? t(quizRow.ctaKey) : undefined}
                    statusLine={t(
                      quizRow.statusLine.key,
                      quizRow.statusLine.params,
                    )}
                    speakCta={quizRow.speakCta}
                    unsynced={quizRow.unsynced}
                    onPress={handleModuleQuizPress}
                    testID="module-quiz-row"
                  />
                </View>
              ) : null
            }
            ItemSeparatorComponent={LessonRowSpacer}
            renderItem={({ item: { lesson: item, steps, status, isNext } }) => {
              return (
                <LessonRow
                  chipLabel={t('screen.level.lessonChip', {
                    n: item.lessonorder ?? '·',
                  })}
                  title={item.lessonname}
                  titleLanguage={item.textLanguage?.lessonname}
                  status={status}
                  isNext={isNext}
                  ctaLabel={isNext ? t(plan.upNextCtaKey) : undefined}
                  steps={steps}
                  unsynced={lessonQuizUnsyncedFor(item.lessonid)}
                  onPress={() => handleItemPress(item)}
                  testID={`lesson-row-${item.lessonid}`}
                />
              );
            }}
            keyExtractor={KeyExtractorHelper}
          />
          {nextStep && footer && (
            <View
              style={{
                paddingHorizontal: theme.layouts.pageHorizontalPadding,
                paddingTop: 12,
                paddingBottom: theme.layouts.pageVerticalPadding,
                borderTopWidth: 1,
                borderTopColor: theme.colors.divider,
              }}>
              <AppButton
                label={t(footer.key, footer.params)}
                fullWidth
                onPress={() =>
                  nextStep.kind === 'moduleQuiz'
                    ? handleModuleQuizPress()
                    : upNext && handleItemPress(upNext)
                }
              />
            </View>
          )}
        </View>
      </LayoutScrollView>
    );
  }

  // Kids Level Detail: the module's name and how far the learner is, then a
  // card for each lesson, the module quiz as a last card, and the one
  // button that starts what comes next.
  const kidsHeader = (
    // As wide as the row of cards under it.
    <View
      style={{
        width: '100%',
        padding: theme.layouts.large,
        gap: theme.layouts.small,
      }}>
      {!!headerUnit?.levelname && (
        <Text
          accessibilityRole="header"
          style={{
            fontFamily: screenTitleType.fontFamily,
            fontSize: screenTitleType.fontSize,
            lineHeight: screenTitleType.lineHeight,
            color: theme.colors.onSurface,
          }}>
          {headerUnit.levelname}
        </Text>
      )}
      {!!headerUnit?.leveldescription && (
        <Text
          style={{
            fontFamily: bodyType.fontFamily,
            fontSize: bodyType.fontSize,
            lineHeight: bodyType.lineHeight,
            color: theme.colors.onSurface,
          }}>
          {headerUnit.leveldescription}
        </Text>
      )}
      {!lessonsKnown ? (
        <View testID="level-lessons-loading" style={{ paddingVertical: 8 }}>
          <ActivityIndicator size="small" color={theme.colors.primary} />
        </View>
      ) : (
        // A module with no lessons has no count: never "0 of 0".
        plan.lessons.length > 0 && (
          <View style={{ gap: theme.layouts.small }}>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                gap: theme.layouts.small,
              }}>
              <Text
                style={{
                  flex: 1,
                  fontFamily: bodyFontSemi,
                  fontSize: uiBodyType.fontSize,
                  lineHeight: uiBodyType.lineHeight,
                  color: theme.colors.onSurface,
                }}>
                {t(
                  certificateOnLevel(awardsOverview, { levelId })
                    ? 'screen.level.progressWithCertificate'
                    : 'screen.library.lessonsProgress',
                  { done: doneCount, total: plan.lessons.length },
                )}
              </Text>
              <Text
                style={{
                  fontFamily: bodyFontSemi,
                  fontSize: uiBodyType.fontSize,
                  lineHeight: uiBodyType.lineHeight,
                  color: theme.colors.onSurface,
                }}>
                {`${levelProgress}%`}
              </Text>
            </View>
            <ProgressBar progress={levelProgress / 100} height={10} />
          </View>
        )
      )}
    </View>
  );

  const renderKidsQuiz = () => {
    if (!quizRow || !lessonsKnown) return null;
    const chip = t(MODULE_QUIZ_KEYS.chip);
    const count = t(quizRow.countText.key, quizRow.countText.params);
    const cta = quizRow.ctaKey ? t(quizRow.ctaKey) : undefined;
    const statusLine = t(quizRow.statusLine.key, quizRow.statusLine.params);
    return (
      <ProgressCard
        themeIndex={plan.lessons.length % ProgressCardColors.length}
        // The tiger: of the course animals, the one that is on no lesson card.
        image={DashboardCardColors[4].image}
        eyebrow={chip}
        title={count}
        description=""
        status={quizRow.status}
        statusText={statusLine}
        isNext={quizRow.isNext}
        ctaLabel={cta}
        unsynced={quizRow.unsynced}
        onPress={handleModuleQuizPress}
        testID="module-quiz-row"
        accessibilityLabel={cardLabel(
          chip,
          count,
          quizRow.speakCta ? cta : undefined,
          statusLine,
        )}
        accessibilityHint={
          quizRow.isNext ? t('screen.level.upNextHint') : undefined
        }
      />
    );
  };

  return (
    <LayoutScrollView backgroundColor={theme.colors.surface}>
      <DefaultBackgroundImage />
      <FlatList
        key={numOfColumn}
        style={{
          flex: 1,
          width: '100%',
        }}
        numColumns={numOfColumn}
        data={plan.lessons}
        ListHeaderComponent={kidsHeader}
        ListFooterComponent={renderKidsQuiz()}
        renderItem={({
          item: { lesson: item, status, steps, isNext },
          index,
        }) => {
          const chip = t('screen.level.lessonChip', {
            n: item.lessonorder ?? '·',
          });
          const statusText = t(`screen.level.lessonRowStatus.${status}`);
          const cta = isNext ? t(plan.upNextCtaKey) : undefined;
          return (
            <ProgressCard
              themeIndex={index % ProgressCardColors.length}
              image={LessonPictures[index % LessonPictures.length]}
              uploadedImage={getRemoteResourceUrl(`lesson-${item.lessonid}.jpg`)}
              eyebrow={chip}
              title={item.lessonname}
              titleLanguage={item.textLanguage?.lessonname}
              description={item.lessondescription}
              descriptionLanguage={item.textLanguage?.lessondescription}
              status={status}
              statusText={statusText}
              steps={steps}
              isNext={isNext}
              ctaLabel={cta}
              unsynced={lessonQuizUnsyncedFor(item.lessonid)}
              onPress={() => handleItemPress(item)}
              testID={`lesson-row-${item.lessonid}`}
              accessibilityLabel={cardLabel(
                chip,
                item.lessonname,
                cta ?? statusText,
                describeSteps(steps, t),
                item.lessondescription,
              )}
              accessibilityHint={
                isNext ? t('screen.level.upNextHint') : undefined
              }
            />
          );
        }}
        keyExtractor={KeyExtractorHelper}
        showsVerticalScrollIndicator={false}
      />
      {nextStep && footer && (
        <KidsFooter
          label={t(footer.key, footer.params)}
          onPress={() =>
            nextStep.kind === 'moduleQuiz'
              ? handleModuleQuizPress()
              : upNext && handleItemPress(upNext)
          }
        />
      )}
    </LayoutScrollView>
  );
}
