import { BackButton, DrawerButton, LearnerBackButton } from '@/components';
import { useHeaderTitleMaxWidth } from '@/components/ui/headerTitleWidth';
import { khmerRoom } from '@/components/ui/khmerRoom';
import { useAppSelector } from '@/redux';
import { getSelectedLanguage } from '@/redux/slices';
import { useDesign, useFont, useNavShell } from '@/services';
import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';
import { useTheme } from 'styled-components/native';

/**
 * The header bar of the learner's pages (back arrow, menu button, colours,
 * titles), for every stack that shows them.
 */
export function useLearnerStackOptions() {
  const theme = useTheme();
  const font = useFont('semi');
  const { isCorporate } = useDesign();
  const displayBold = useFont('bold', 'display');
  const { t } = useTranslation();
  const { isDrawer } = useNavShell();
  const isKhmer = useAppSelector(getSelectedLanguage) === 'km';
  // A title is one line: in Khmer it gets room below for the lowest signs.
  const titleRoom = (size: number) => (isKhmer ? khmerRoom(size) : undefined);
  // The web's stack header takes no style for the title's box: beside the rail
  // or side menu the title's own width is limited. Android draws these headers
  // itself.
  const titleMaxWidth = useHeaderTitleMaxWidth();
  const titleWidth =
    Platform.OS === 'web' && titleMaxWidth !== undefined
      ? { maxWidth: titleMaxWidth }
      : undefined;

  // Child app bar (handoff §4): 18px display-bold on corporate; kids keep the stack's h4.
  const childHeaderTitleStyle = isCorporate
    ? {
        fontFamily: displayBold,
        fontSize: theme.fontSizes.subtitle,
        color: theme.colors.onBackground,
        ...titleRoom(theme.fontSizes.subtitle),
        ...titleWidth,
      }
    : undefined;

  // Web only: a reload or a direct link rebuilds the stack with one entry,
  // and the stock header draws nothing when there's no history. A native
  // deep link hits the same one-entry gap (canGoBack is false, so the
  // default headerLeft below renders nothing), which we accept for now.
  const learnerBackFor = (fallback: string) =>
    Platform.OS === 'web'
      ? { headerLeft: () => <LearnerBackButton fallback={fallback} /> }
      : {};

  const screenOptions: NativeStackNavigationOptions = {
    headerShadowVisible: false,
    headerTitleStyle: {
      fontFamily: isCorporate ? displayBold : font,
      fontSize: theme.fontSizes.h4,
      color: theme.colors.onBackground,
      ...titleRoom(theme.fontSizes.h4),
      ...titleWidth,
    },
    headerTitleAlign: 'center',
    // Same shell check as (home)/_layout.tsx: only the kids drawer shell has
    // a drawer to toggle, so only it gets the hamburger. The corporate
    // permanent rail has no drawer, and the corporate phone tab bar has no
    // drawer either (it's a Tabs navigator, not nested in a Drawer).
    headerRight: isDrawer ? () => <DrawerButton /> : undefined,
    // F-12: on Android, react-native-screens can't relabel the stock
    // native-stack back button (setBackTitle is a no-op there), so it
    // keeps the OS's own English "Navigate up" even in the Khmer UI.
    // Render our own labelled BackButton instead — only when there's
    // somewhere to go back to, so the first screen in the stack stays
    // headerLeft-less. Web keeps its existing per-screen behaviour
    // (learnerBackFor's reload fallback, or the stock web back button
    // where that isn't set) untouched.
    ...(Platform.OS !== 'web'
      ? {
          headerLeft: ({ canGoBack }) => (canGoBack ? <BackButton /> : null),
        }
      : {}),
  };

  /** A lesson's page; `levelsFallback` is where its arrow leads on the web. */
  const lessonOptions = (levelsFallback: string): NativeStackNavigationOptions => ({
    ...learnerBackFor(levelsFallback),
    // Both designs: no title text in the bar, the page has its own.
    headerTitle: () => null,
    // Corporate Lesson screen (handoff, matching Level Detail,
    // amended 26 Sep): the back icon is the app's standard Material
    // arrow — same as everywhere else.
    ...(isCorporate
      ? {
          ...(Platform.OS !== 'web'
            ? {
                headerLeft: ({ canGoBack }) =>
                  canGoBack ? <BackButton /> : null,
              }
            : {
                headerLeft: () => (
                  <LearnerBackButton fallback={levelsFallback} />
                ),
              }),
        }
      : {}),
  });

  const practiceOptions: NativeStackNavigationOptions = {
    headerStyle: {
      backgroundColor: theme.colors.background,
    },
    ...(childHeaderTitleStyle
      ? { headerTitleStyle: childHeaderTitleStyle }
      : {}),
  };

  const quizOptions: NativeStackNavigationOptions = {
    // Only the pre-mount fallback: QuizScreen sets the real quiz name
    // via navigation.setOptions at mount, from the selected module in
    // redux.
    title: t('screen.lesson.quizTitle'),
    headerStyle: {
      backgroundColor: theme.colors.background,
    },
    headerRight: () => undefined,
    ...(childHeaderTitleStyle
      ? { headerTitleStyle: childHeaderTitleStyle }
      : {}),
  };

  // The web shows no arrow here. Native keeps the stack's labelled one:
  // a `null` here makes Android draw its own, with its own English
  // name.
  const resultOptions: NativeStackNavigationOptions =
    Platform.OS === 'web' ? { headerLeft: () => null } : {};

  return {
    screenOptions,
    learnerBackFor,
    lessonOptions,
    practiceOptions,
    quizOptions,
    resultOptions,
  };
}
