import { DrawerButton, LogoutButton } from '@/components';
import { useNavShellOptions } from '@/components/ui/navShellOptions';
import OfflineAnnouncerRegion from '@/components/ui/OfflineAnnouncerRegion';
import { useAppSelector } from '@/redux';
import { getProfile } from '@/redux/slices';
import useHeldEnter from '@/screens/Teacher/parts/useHeldEnter';
import TeacherBackButton from '@/screens/Teacher/TeacherBackButton';
import { useDesign } from '@/services';
import { LEARNER_HOME_ROUTE, routeForProfile } from '@/services/session';
import { MaterialIcons } from '@expo/vector-icons';
import { Redirect, Tabs, usePathname } from 'expo-router';
import { Drawer } from 'expo-router/drawer';
import { useTranslation } from 'react-i18next';
import { useTheme } from 'styled-components/native';

// The teacher's pages have a navigator of their own, under the (app) Stack and
// a sibling of the learner's (home), in the same shell (useNavShell).
export default function Teacher() {
  const profile = useAppSelector(getProfile);
  // A learner has no business here. With no profile (the moment of signing
  // out) the navigator stays: the guard in app/(app)/_layout.tsx moves on.
  if (profile && routeForProfile(profile) === LEARNER_HOME_ROUTE) {
    return <Redirect href={LEARNER_HOME_ROUTE} />;
  }
  return (
    <>
      <TeacherShell />
      {/* The web's one offline live region, above every route that shows a banner. */}
      <OfflineAnnouncerRegion />
    </>
  );
}

const backToLearners = () => <TeacherBackButton parent="/teacher/learners" />;
const backToScores = () => <TeacherBackButton parent="/teacher/scores" />;
// The learner's pages seen by a teacher (preview/_layout): they have their own
// header, and start anew each time they are opened.
const preview = { headerShown: false, unmountOnBlur: true };

function TeacherShell() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { isCorporate } = useDesign();
  const {
    isTabs,
    hasPermanentNav,
    tabScreenOptions,
    litTabOptions,
    phoneHeaderOptions,
    drawerScreenOptions,
    drawerContent,
    appBarStyle,
  } = useNavShellOptions();
  const pathname = usePathname();
  // For all of the teacher's pages, and gone with them.
  useHeldEnter();
  const myClass = t(isCorporate ? 'teacher.nav.cohort' : 'teacher.nav.class');

  // As in the learner's layout: every hook is above this branch, and a swap of
  // shells remounts the navigator (nested navigation state starts again).
  if (isTabs) {
    const tab = (
      label: string,
      testID: string,
      icon: keyof typeof MaterialIcons.glyphMap,
    ) => ({
      ...phoneHeaderOptions,
      title: label,
      tabBarTestID: testID,
      tabBarAccessibilityLabel: label,
      tabBarIcon: ({ color, size }: { color: string; size: number }) => (
        <MaterialIcons name={icon} size={size} color={color} />
      ),
    });
    // A detail page has no tab of its own; while it is open the tab it belongs
    // to stays lit.
    const lit = (below: string, icon: keyof typeof MaterialIcons.glyphMap) =>
      pathname.startsWith(below) ? litTabOptions(icon) : {};
    // Pushed pages: no tab of their own (href: null).
    const detail = (title: string, headerLeft: () => JSX.Element) => ({
      ...phoneHeaderOptions,
      href: null,
      title,
      headerLeft,
    });

    return (
      <Tabs backBehavior="history" screenOptions={tabScreenOptions}>
        <Tabs.Screen
          name="index"
          options={tab(myClass, 'tab-teacher-class', 'home')}
        />
        <Tabs.Screen
          name="learners/index"
          options={{
            ...tab(t('teacher.nav.learners'), 'tab-teacher-learners', 'people'),
            ...lit('/teacher/learners/', 'people'),
          }}
        />
        <Tabs.Screen
          name="scores/index"
          options={{
            ...tab(
              t('teacher.nav.scores'),
              'tab-teacher-scores',
              'insert-chart-outlined',
            ),
            ...lit('/teacher/scores/', 'insert-chart-outlined'),
            ...lit('/teacher/preview', 'insert-chart-outlined'),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            ...tab(
              t('drawer.profile'),
              'tab-teacher-profile',
              'account-circle',
            ),
            headerRight: () => <LogoutButton />,
            headerRightContainerStyle: {
              paddingRight: theme.layouts.medium,
            },
          }}
        />
        <Tabs.Screen
          name="learners/[studentid]"
          options={detail(t('teacher.nav.learners'), backToLearners)}
        />
        <Tabs.Screen
          name="scores/[lessonid]"
          options={detail(t('teacher.nav.scores'), backToScores)}
        />
        <Tabs.Screen
          name="scores/module/[levelid]"
          options={detail(t('screen.level.moduleQuiz.chip'), backToScores)}
        />
        <Tabs.Screen name="preview" options={{ href: null, ...preview }} />
        <Tabs.Screen name="[...old]" options={{ href: null }} />
      </Tabs>
    );
  }

  // My class, Learners and Scores: beside the rail or side menu they carry
  // their own title, so they have no header bar.
  const section = (title: string) => ({
    headerShown: !hasPermanentNav,
    title,
  });
  const detail = (title: string, headerLeft: () => JSX.Element) => ({
    headerShown: true,
    title,
    headerLeft,
  });

  return (
    <Drawer
      backBehavior="history"
      drawerContent={drawerContent}
      screenOptions={{
        ...drawerScreenOptions,
        // The kids design sets a teacher's titles to the left.
        headerTitleAlign: isCorporate ? 'center' : 'left',
        headerRight: hasPermanentNav ? undefined : () => <DrawerButton />,
        headerShadowVisible: false,
        headerStyle: appBarStyle,
      }}>
      <Drawer.Screen name="index" options={section(myClass)} />
      <Drawer.Screen
        name="learners/index"
        options={section(t('teacher.nav.learners'))}
      />
      <Drawer.Screen
        name="scores/index"
        options={section(t('teacher.nav.scores'))}
      />
      <Drawer.Screen name="profile" options={{ title: t('drawer.profile') }} />
      <Drawer.Screen
        name="learners/[studentid]"
        options={detail(t('teacher.nav.learners'), backToLearners)}
      />
      <Drawer.Screen
        name="scores/[lessonid]"
        options={detail(t('teacher.nav.scores'), backToScores)}
      />
      <Drawer.Screen
        name="scores/module/[levelid]"
        options={detail(t('screen.level.moduleQuiz.chip'), backToScores)}
      />
      <Drawer.Screen name="preview" options={preview} />
      <Drawer.Screen name="[...old]" options={{ headerShown: false }} />
    </Drawer>
  );
}
