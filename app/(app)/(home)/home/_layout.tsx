import { BackButton, LearnerBackButton } from '@/components';
import { useLearnerStackOptions } from '@/components/ui/useLearnerStackOptions';
import { useAppSelector } from '@/redux';
import { getResourcePath } from '@/redux/slices';
import { useDesign, useSetting } from '@/services';
import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import type { RouteProp, ParamListBase } from '@react-navigation/native';
import { Stack, router } from 'expo-router';
import _ from 'lodash';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

export default function HomeStack() {
  const { isCorporate } = useDesign();
  const { t } = useTranslation();
  const { updateResourcePath } = useSetting();
  const resourcePath = useAppSelector(getResourcePath);
  const {
    screenOptions,
    learnerBackFor,
    lessonOptions,
    practiceOptions,
    quizOptions,
    resultOptions,
  } = useLearnerStackOptions();

  // Same shell check as (home)/_layout.tsx: only the kids drawer shell has
  // a drawer to toggle, so only it gets the hamburger. The corporate
  // permanent rail has no drawer, and the corporate phone tab bar has no
  // drawer either (it's a Tabs navigator, not nested in a Drawer) — both
  // drop the button, same as before.

  useEffect(() => {
    if (!_.isEmpty(resourcePath)) return;
    updateResourcePath();
  }, []);

  return (
    <Stack
      initialRouteName="subjects"
      screenOptions={screenOptions}>
      <Stack.Screen
        name="subjects"
        options={{
          title: t('screen.subject.header'),
          // Corporate Home (v2 design): the greeting header replaces the stack
          // title, so the bar draws no "Subjects" title. It is not a heading:
          // the only heading on Home is "All curricula". `title` stays
          // set: the web tab title, the task switcher and the back stack still
          // use it. Kids keep the stock centred title.
          ...(isCorporate ? { headerTitle: () => null } : {}),
        }}
      />
      <Stack.Screen
        name="courses"
        options={{
          title: t('screen.course.header'),
          ...learnerBackFor('/home/subjects'),
        }}
      />
      <Stack.Screen
        name="units"
        options={{
          title: t('screen.unit.header'),
          ...learnerBackFor('/home/courses'),
        }}
      />
      <Stack.Screen
        name="levels"
        // expo-router's Screen typing declares `options` as a plain object
        // (NativeStackNavigationOptions), but at runtime it forwards a
        // function form straight through to the same underlying
        // react-navigation Screen, which does support `options` as a
        // function of `route`/`navigation` — see
        // node_modules/expo-router/build/useScreens.js. Cast to bridge that
        // typing gap without changing behavior.
        options={(({ route }: { route: RouteProp<ParamListBase, string> }) => {
          // Library isn't part of this drill-down Stack, so a level opened
          // from it (LibraryScreen's `from: 'library'` param) has no
          // back-stack entry pointing at Library — this stack's normal back
          // handling (native default / web's LearnerBackButton fallback
          // below) would instead pop to /home/units, the drill-down's
          // parent, or — once the learner has actually browsed Subjects →
          // Courses → Units — silently back into that history instead of
          // Library, since LearnerBackButton only falls back when
          // canGoBack() is false. So when opened `from: 'library'`,
          // override the header back button with one that unconditionally
          // navigates to /library — never router.back() — regardless of
          // what's on this stack underneath, and disable the swipe-back
          // gesture so it can't sneak past this override (LevelSelection-
          // Screen's `beforeRemove` listener covers hardware back /
          // swipe-back attempts that do get through). A normal drill-down
          // visit (no `from` param) keeps #93/#94's existing options
          // untouched.
          const fromLibrary = route.params
            ? (route.params as { from?: string }).from === 'library'
            : false;
          if (fromLibrary) {
            // Both designs: no title text in the bar (the page has its own,
            // handoff §3, amended 26 Sep), and back navigates to Library
            // instead of the drill-down stack. `title` stays set: native
            // uses it (the browser tab does not).
            return {
              title: t('screen.level.header'),
              headerTitle: () => null,
              gestureEnabled: false,
              headerLeft: () => (
                <BackButton onPress={() => router.navigate('/library')} />
              ),
            };
          }
          return {
            title: t('screen.level.header'),
            // Both designs: no title text in the bar, the page has its own.
            headerTitle: () => null,
            ...learnerBackFor('/home/units'),
            // Corporate Level Detail (handoff §3, amended 26 Sep): the back
            // icon is the app's standard Material arrow — same as everywhere
            // else.
            ...(isCorporate
              ? {
                  ...(Platform.OS !== 'web'
                    ? {
                        // Explicitly typed: unlike the plain-object `options`
                        // on the other Stack.Screens, this object is built
                        // inside a function whose return value is cast with
                        // `as unknown as NativeStackNavigationOptions` at the
                        // end, so it loses the contextual typing that would
                        // otherwise infer `canGoBack` from
                        // NativeStackNavigationOptions.
                        headerLeft: ({
                          canGoBack,
                        }: {
                          canGoBack?: boolean;
                        }) => (canGoBack ? <BackButton /> : null),
                      }
                    : {
                        // Web's learnerBackFor above skips headerLeft for
                        // corporate, which left the Material arrow instead of
                        // this screen's chevron. Use the same reload-fallback
                        // back button.
                        headerLeft: () => (
                          <LearnerBackButton fallback="/home/units" />
                        ),
                      }),
                }
              : {}),
          };
        }) as unknown as NativeStackNavigationOptions}
      />
      <Stack.Screen name="lessons/index" options={lessonOptions('/home/levels')} />
      <Stack.Screen name="lessons/[id]" />
      <Stack.Screen name="practices/[id]" options={practiceOptions} />
      <Stack.Screen name="quizzes/[id]" options={quizOptions} />
      <Stack.Screen name="result" options={resultOptions} />
    </Stack>
  );
}
