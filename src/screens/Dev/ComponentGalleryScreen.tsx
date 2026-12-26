import {
  AppButton,
  AppCheckbox,
  AppIconButton,
  AppRadio,
  AppSwitch,
  AppTextField,
  Chip,
  CircularProgress,
  ContinueLearningRow,
  CtaPill,
  CurriculumCard,
  EyebrowText,
  LessonRow,
  LessonStepDots,
  LessonStepRow,
  NAV_SIDEBAR_WIDTH,
  NavSidebarView,
  OfflineBanner,
  ProgressBar,
  QuizOption,
  StatusIcon,
  Toast,
} from '@/components/ui';
import type { QuizOptionState } from '@/components/ui/QuizOption';
import type { ToastType } from '@/components/ui/Toast';
import type { ProgressSummary } from '@/models';
import MyProgressSection, {
  myProgressVariantFor,
} from '@/screens/MyProgress/Components/MyProgressSection';
import { ReactNode, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { useTheme } from 'styled-components/native';
import TeacherGallery from './TeacherGallery';

// __DEV__-only visual inventory of every theme-driven primitive under
// src/components/ui/ — see app/(app)/gallery.tsx for the route that guards
// this behind __DEV__, and DevThemeToggle's long-press for the entry point.
// All demo copy is plain English literals; EyebrowText/LessonStepDots
// instances still follow the selected language automatically.

function PlusIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Line
        x1={12}
        y1={5}
        x2={12}
        y2={19}
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
      <Line
        x1={5}
        y1={12}
        x2={19}
        y2={12}
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function HeartIcon({ color }: { color: string }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 20.5s-7.5-4.6-10-9.3C.5 7.8 2.3 4 6 4c2.1 0 3.7 1.2 6 3.6C14.3 5.2 15.9 4 18 4c3.7 0 5.5 3.8 4 7.2-2.5 4.7-10 9.3-10 9.3z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ marginBottom: 36 }}>
      <EyebrowText size={11} style={{ marginBottom: 14 }}>
        {title}
      </EyebrowText>
      {children}
    </View>
  );
}

function Row({ children }: { children: ReactNode }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'flex-start',
        gap: 16,
        marginBottom: 16,
      }}>
      {children}
    </View>
  );
}

// "My progress" fixtures (the real screen needs a logged-in student).
// Curriculum-total semantics: each row's %, bar and "N of M lessons" are
// lessons completed across the whole curriculum (row.lessonsCompleted /
// row.lessonsTotal); the meta names the current grade and level only. The
// currentLevel lesson counts are deliberately different (2 of 4) so a
// regression back to level-scoped numbers shows up in the screenshot.
// Partial: 18 of 44 lessons (41%), 1 of 12 levels. c3 is finished
// (currentLevel null) -> "All levels complete"; c4 has no lessons yet
// (lessonsTotal 0) -> the count is omitted. Phone needs "View all" past c2.
const MP_FIXTURE_PARTIAL: ProgressSummary = {
  studentId: 'gallery',
  lessonsCompleted: 18,
  lessonsTotal: 44,
  levelsCompleted: 1,
  levelsTotal: 12,
  overallPercent: 41,
  levelsPercent: 8,
  fetchedAt: Date.UTC(2026, 8, 24, 7, 30),
  curricula: [
    {
      curriculumId: 'c1',
      name: 'Water Conservation in Building Design',
      lessonsCompleted: 10,
      lessonsTotal: 16,
      levelsCompleted: 0,
      levelsTotal: 4,
      percent: 63,
      grades: [],
      currentLevel: {
        levelId: 'l12',
        levelName: 'Level 2',
        gradeName: 'Grade 7',
        lessonsCompleted: 2,
        lessonsTotal: 4,
        percent: 50,
      },
    },
    {
      curriculumId: 'c2',
      name: 'On-Site Renewable Energy Systems',
      lessonsCompleted: 0,
      lessonsTotal: 20,
      levelsCompleted: 0,
      levelsTotal: 6,
      percent: 0,
      grades: [],
      currentLevel: {
        levelId: 'l21',
        levelName: 'Level 1',
        gradeName: 'Grade 8',
        lessonsCompleted: 0,
        lessonsTotal: 5,
        percent: 0,
      },
    },
    {
      curriculumId: 'c3',
      name: 'Designing for Greater Efficiency',
      lessonsCompleted: 8,
      lessonsTotal: 8,
      levelsCompleted: 1,
      levelsTotal: 1,
      percent: 100,
      grades: [],
      currentLevel: null,
    },
    {
      curriculumId: 'c4',
      name: 'Introduction to Green Building',
      lessonsCompleted: 0,
      lessonsTotal: 0,
      levelsCompleted: 0,
      levelsTotal: 1,
      percent: 0,
      grades: [],
      currentLevel: {
        levelId: 'l41',
        levelName: 'Level 1',
        gradeName: 'Grade 9',
        lessonsCompleted: 0,
        lessonsTotal: 0,
        percent: 0,
      },
    },
  ],
};

// Nothing started: ring 0%, stats "0 of N".
const MP_FIXTURE_EMPTY: ProgressSummary = {
  studentId: 'gallery-empty',
  lessonsCompleted: 0,
  lessonsTotal: 36,
  levelsCompleted: 0,
  levelsTotal: 10,
  overallPercent: 0,
  levelsPercent: 0,
  fetchedAt: Date.UTC(2026, 8, 24, 7, 30),
  curricula: MP_FIXTURE_PARTIAL.curricula.slice(0, 2).map(row => ({
    ...row,
    lessonsCompleted: 0,
    percent: 0,
    currentLevel: row.currentLevel
      ? {
          ...row.currentLevel,
          levelName: 'Level 1',
          lessonsCompleted: 0,
          percent: 0,
        }
      : null,
  })),
};

const MP_NAME = 'Camila Gutiérrez';

function Swatch({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ alignItems: 'flex-start', gap: 6 }}>
      {children}
      <EyebrowText size={8}>{label}</EyebrowText>
    </View>
  );
}

export default function ComponentGalleryScreen() {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const mpVariant = myProgressVariantFor(width, theme.breakpoints);
  const [sidebarActive, setSidebarActive] = useState<'home' | 'progress'>(
    'progress',
  );
  const [mpRetries, setMpRetries] = useState(0);

  // Selection controls — one "off" and one "on" instance per component,
  // each independently toggleable.
  const [checkboxOff, setCheckboxOff] = useState(false);
  const [checkboxOn, setCheckboxOn] = useState(true);
  const [radioOff, setRadioOff] = useState(false);
  const [radioOn, setRadioOn] = useState(true);
  const [switchOff, setSwitchOff] = useState(false);
  const [switchOn, setSwitchOn] = useState(true);

  // Chips
  const [pressableChipIndex, setPressableChipIndex] = useState(0);
  const pressableChipLabels = ['Reading', 'Math', 'Science', 'Khmer'];

  // Progress
  const [randomProgress, setRandomProgress] = useState(0.42);

  // QuizOption interactive group
  const [selectedQuizIndex, setSelectedQuizIndex] = useState<number | null>(
    null,
  );
  const quizChoices = ['Option A', 'Option B', 'Option C', 'Option D'];

  // Toast + banner
  const [toastVisible, setToastVisible] = useState(false);
  const [toastType, setToastType] = useState<ToastType>('success');
  const [offlineVisible, setOfflineVisible] = useState(false);

  // Text fields
  const [searchValue, setSearchValue] = useState('');
  const [secureValue, setSecureValue] = useState('');

  const showToast = (type: ToastType) => {
    setToastType(type);
    setToastVisible(true);
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
        <Section title={`My progress · partial (${mpVariant})`}>
          <View testID="mp-partial">
            <MyProgressSection
              summary={MP_FIXTURE_PARTIAL}
              loading={false}
              error={false}
              isStale={false}
              onRetry={() => {}}
              studentName={MP_NAME}
              variant={mpVariant}
            />
          </View>
        </Section>

        <Section title="My progress · nothing started">
          <MyProgressSection
            summary={MP_FIXTURE_EMPTY}
            loading={false}
            error={false}
            isStale={false}
            onRetry={() => {}}
            studentName={MP_NAME}
            variant={mpVariant}
          />
        </Section>

        <Section title="My progress · loading (no cache)">
          <MyProgressSection
            loading
            error={false}
            isStale={false}
            onRetry={() => {}}
            studentName={MP_NAME}
            variant={mpVariant}
          />
        </Section>

        <Section
          title={`My progress · error (no cache) · retries ${mpRetries}`}>
          <MyProgressSection
            loading={false}
            error
            isStale={false}
            onRetry={() => setMpRetries(n => n + 1)}
            studentName={MP_NAME}
            variant={mpVariant}
          />
        </Section>

        <Section title="My progress · stale cache">
          <MyProgressSection
            summary={MP_FIXTURE_PARTIAL}
            loading={false}
            error
            isStale
            onRetry={() => {}}
            studentName={MP_NAME}
            variant={mpVariant}
          />
        </Section>

        <Section
          title={`Sidebar (desktop shell) · ${
            sidebarActive === 'progress' ? 'My progress' : 'Home'
          } active`}>
          <View
            testID="nav-sidebar"
            style={{
              flexDirection: 'row',
              height: 860,
              borderWidth: 1,
              borderColor: theme.colors.divider,
              borderRadius: theme.radii.card,
              overflow: 'hidden',
              backgroundColor: theme.colors.background,
            }}>
            {/* Fixed-width wrapper: NavSidebarView fills its parent's height
                with flex: 1, which in this row would also grow its width. */}
            <View style={{ width: NAV_SIDEBAR_WIDTH }}>
              <NavSidebarView
                items={[
                  {
                    key: 'home',
                    label: 'Home',
                    icon: 'home',
                    active: sidebarActive === 'home',
                    onPress: () => setSidebarActive('home'),
                  },
                  {
                    key: 'progress',
                    label: 'My progress',
                    icon: 'insert-chart-outlined',
                    active: sidebarActive === 'progress',
                    onPress: () => setSidebarActive('progress'),
                  },
                ]}
                studentName={MP_NAME}
                // In the app the profile block opens Profile, not My progress.
                onProfilePress={() => {}}
                onLogout={() => {}}
              />
            </View>
            {mpVariant === 'desktop' && (
              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{
                  paddingVertical: 36,
                  paddingHorizontal: 48,
                }}>
                <MyProgressSection
                  summary={MP_FIXTURE_PARTIAL}
                  loading={false}
                  error={false}
                  isStale={false}
                  onRetry={() => {}}
                  studentName={MP_NAME}
                  variant="desktop"
                />
              </ScrollView>
            )}
          </View>
        </Section>

        <Section title="Buttons">
          <Row>
            <Swatch label="primary lg / rest">
              <AppButton label="Continue" onPress={() => {}} />
            </Swatch>
            <Swatch label="primary lg / loading">
              <AppButton label="Continue" loading loadingLabel="Saving..." />
            </Swatch>
            <Swatch label="primary lg / disabled">
              <AppButton label="Continue" disabled />
            </Swatch>
            <Swatch label="secondary lg">
              <AppButton
                variant="secondary"
                label="Cancel"
                onPress={() => {}}
              />
            </Swatch>
            <Swatch label="tertiary md">
              <AppButton
                variant="tertiary"
                size="md"
                label="Skip"
                onPress={() => {}}
              />
            </Swatch>
            <Swatch label="destructive lg">
              <AppButton
                variant="destructive"
                label="Delete"
                onPress={() => {}}
              />
            </Swatch>
          </Row>
          <Row>
            <Swatch label="size lg">
              <AppButton size="lg" label="Large" onPress={() => {}} />
            </Swatch>
            <Swatch label="size md">
              <AppButton size="md" label="Medium" onPress={() => {}} />
            </Swatch>
            <Swatch label="size sm">
              <AppButton size="sm" label="Small" onPress={() => {}} />
            </Swatch>
          </Row>
          <Row>
            <Swatch label="icon / plain">
              <AppIconButton
                variant="plain"
                icon={<PlusIcon color={theme.colors.primary} />}
                accessibilityLabel="Add"
                onPress={() => {}}
              />
            </Swatch>
            <Swatch label="icon / filled">
              <AppIconButton
                variant="filled"
                icon={<PlusIcon color={theme.colors.onPrimary} />}
                accessibilityLabel="Add"
                onPress={() => {}}
              />
            </Swatch>
            <Swatch label="icon / surface">
              <AppIconButton
                variant="surface"
                icon={<HeartIcon color={theme.colors.primary} />}
                accessibilityLabel="Favorite"
                onPress={() => {}}
              />
            </Swatch>
          </Row>
        </Section>

        <Section title="Text fields">
          <Row>
            <Swatch label="default / empty">
              <AppTextField
                value=""
                onChangeText={() => {}}
                placeholder="Enter your name"
              />
            </Swatch>
            <Swatch label="focused">
              <AppTextField
                value=""
                onChangeText={() => {}}
                placeholder="Autofocused"
                autoFocus
              />
            </Swatch>
            <Swatch label="error">
              <AppTextField
                value="oops"
                onChangeText={() => {}}
                error="Something went wrong"
              />
            </Swatch>
            <Swatch label="disabled">
              <AppTextField
                value="Read only"
                onChangeText={() => {}}
                disabled
              />
            </Swatch>
            <Swatch label="search">
              <AppTextField
                variant="search"
                value={searchValue}
                onChangeText={setSearchValue}
                placeholder="Search lessons"
              />
            </Swatch>
            <Swatch label="secure / eye">
              <AppTextField
                value={secureValue}
                onChangeText={setSecureValue}
                placeholder="Password"
                secureTextEntry
              />
            </Swatch>
          </Row>
        </Section>

        <Section title="Selection">
          <Row>
            <Swatch label="checkbox / off">
              <AppCheckbox value={checkboxOff} onValueChange={setCheckboxOff} />
            </Swatch>
            <Swatch label="checkbox / on">
              <AppCheckbox value={checkboxOn} onValueChange={setCheckboxOn} />
            </Swatch>
            <Swatch label="radio / off">
              <AppRadio value={radioOff} onValueChange={setRadioOff} />
            </Swatch>
            <Swatch label="radio / on">
              <AppRadio value={radioOn} onValueChange={setRadioOn} />
            </Swatch>
            <Swatch label="switch / off">
              <AppSwitch value={switchOff} onValueChange={setSwitchOff} />
            </Swatch>
            <Swatch label="switch / on">
              <AppSwitch value={switchOn} onValueChange={setSwitchOn} />
            </Swatch>
          </Row>
        </Section>

        <Section title="Chips">
          <Row>
            <Swatch label="default">
              <Chip label="Grade 3" />
            </Swatch>
            <Swatch label="active">
              <Chip label="Grade 3" active />
            </Swatch>
          </Row>
          <Row>
            {pressableChipLabels.map((label, index) => (
              <Chip
                key={label}
                label={label}
                active={pressableChipIndex === index}
                onPress={() => setPressableChipIndex(index)}
              />
            ))}
          </Row>
        </Section>

        <Section title="Progress">
          <Row>
            <Swatch label="linear / default 62%">
              <View style={{ width: 160 }}>
                <ProgressBar progress={0.62} />
              </View>
            </Swatch>
            <Swatch label="linear / quiz 30%">
              <View style={{ width: 160 }}>
                <ProgressBar progress={0.3} variant="quiz" />
              </View>
            </Swatch>
            <Swatch label="circular 62% / size 72">
              <CircularProgress progress={0.62} size={72} />
            </Swatch>
            <Swatch label="animated demo">
              <View style={{ alignItems: 'flex-start', gap: 8 }}>
                <CircularProgress progress={randomProgress} size={72} />
                <AppButton
                  size="sm"
                  variant="tertiary"
                  label="Randomize"
                  onPress={() => setRandomProgress(Math.random())}
                />
              </View>
            </Swatch>
          </Row>
        </Section>

        <Section title="Lesson step dots">
          <EyebrowText size={9} style={{ marginBottom: 10 }}>
            With labels
          </EyebrowText>
          <Row>
            <Swatch label="all todo">
              <LessonStepDots
                steps={{ learning: 'todo', practice: 'todo', quiz: 'todo' }}
              />
            </Swatch>
            <Swatch label="mixed">
              <LessonStepDots
                steps={{
                  learning: 'done',
                  practice: 'current',
                  quiz: 'todo',
                }}
              />
            </Swatch>
            <Swatch label="all done">
              <LessonStepDots
                steps={{ learning: 'done', practice: 'done', quiz: 'done' }}
              />
            </Swatch>
            <Swatch label="multi-item counts (Practice 1/2)">
              <LessonStepDots
                steps={{
                  learning: { state: 'done', done: 2, total: 2 },
                  practice: { state: 'current', done: 1, total: 2 },
                  quiz: { state: 'todo' },
                }}
              />
            </Swatch>
          </Row>
          <EyebrowText size={9} style={{ marginBottom: 10 }}>
            Without labels
          </EyebrowText>
          <Row>
            <Swatch label="all todo">
              <LessonStepDots
                showLabels={false}
                steps={{ learning: 'todo', practice: 'todo', quiz: 'todo' }}
              />
            </Swatch>
            <Swatch label="mixed">
              <LessonStepDots
                showLabels={false}
                steps={{
                  learning: 'done',
                  practice: 'current',
                  quiz: 'todo',
                }}
              />
            </Swatch>
            <Swatch label="all done">
              <LessonStepDots
                showLabels={false}
                steps={{ learning: 'done', practice: 'done', quiz: 'done' }}
              />
            </Swatch>
          </Row>
        </Section>

        <Section title="Status icon">
          <Row>
            <Swatch label="done">
              <StatusIcon status="done" />
            </Swatch>
            <Swatch label="in progress">
              <StatusIcon status="inProgress" />
            </Swatch>
            <Swatch label="todo">
              <StatusIcon status="todo" />
            </Swatch>
            <Swatch label="up next">
              <StatusIcon status="upNext" />
            </Swatch>
          </Row>
        </Section>

        <Section title="CTA pill">
          <Row>
            <Swatch label="start">
              <CtaPill label="Start" />
            </Swatch>
            <Swatch label="continue">
              <CtaPill label="Continue" />
            </Swatch>
          </Row>
        </Section>

        <Section title="Lesson row">
          <View style={{ width: 360, gap: 12 }}>
            <Swatch label="done">
              <LessonRow
                chipLabel="Lesson 1"
                title="Introduction to Fractions"
                status="done"
                isNext={false}
                steps={{ learning: 'done', practice: 'done', quiz: 'done' }}
                onPress={() => {}}
              />
            </Swatch>
            <Swatch label="todo + isNext / Start pill">
              <LessonRow
                chipLabel="Lesson 2"
                title="Adding and Subtracting Fractions"
                status="todo"
                isNext
                ctaLabel="Start"
                steps={{ learning: 'current', practice: 'todo', quiz: 'todo' }}
                onPress={() => {}}
              />
            </Swatch>
            <Swatch label="inProgress + isNext / Continue pill">
              <LessonRow
                chipLabel="Lesson 3"
                title="Multiplying Fractions"
                status="inProgress"
                isNext
                ctaLabel="Continue"
                steps={{ learning: 'done', practice: 'current', quiz: 'todo' }}
                onPress={() => {}}
              />
            </Swatch>
            <Swatch label="todo (not next)">
              <LessonRow
                chipLabel="Lesson 4"
                title="Dividing Fractions"
                status="todo"
                isNext={false}
                steps={{ learning: 'todo', practice: 'todo', quiz: 'todo' }}
                onPress={() => {}}
              />
            </Swatch>
          </View>
        </Section>

        <Section title="Lesson step row">
          <View style={{ width: 360, gap: 10 }}>
            <Swatch label="learning · done">
              <LessonStepRow
                type="learning"
                eyebrow="Learning · 1 of 2"
                title="Fixture basics"
                statusText="Done · rewatch any time"
                status="done"
                isNext={false}
                onPress={() => {}}
              />
            </Swatch>
            <Swatch label="practice · in progress · next step (Continue pill)">
              <LessonStepRow
                type="practice"
                eyebrow="Practice · 2 of 2"
                title="10 questions · unscored"
                statusText="In progress"
                status="inProgress"
                isNext
                ctaLabel="Continue"
                onPress={() => {}}
              />
            </Swatch>
            <Swatch label="practice · done, saved on device (not synced)">
              <LessonStepRow
                type="practice"
                eyebrow="Practice · 1 of 2"
                title="8 questions · unscored"
                statusText="Done · saved on device, not synced"
                status="done"
                isNext={false}
                unsynced
                onPress={() => {}}
              />
            </Swatch>
            <Swatch label="quiz · not started">
              <LessonStepRow
                type="quiz"
                eyebrow="Quiz"
                title="10 questions · scored"
                statusText="Not started · pass to finish the lesson"
                status="todo"
                isNext={false}
                onPress={() => {}}
              />
            </Swatch>
          </View>
        </Section>

        <Section title="Quiz option">
          <EyebrowText size={9} style={{ marginBottom: 10 }}>
            Static states
          </EyebrowText>
          <View style={{ gap: 10, marginBottom: 16 }}>
            {(
              [
                'default',
                'selected',
                'correct',
                'incorrect',
              ] as QuizOptionState[]
            ).map(state => (
              <QuizOption
                key={state}
                label={`Option — ${state}`}
                state={state}
              />
            ))}
          </View>
          <EyebrowText size={9} style={{ marginBottom: 10 }}>
            Interactive group
          </EyebrowText>
          <View style={{ gap: 10 }}>
            {quizChoices.map((label, index) => (
              <QuizOption
                key={label}
                label={label}
                state={selectedQuizIndex === index ? 'selected' : 'default'}
                onPress={() => setSelectedQuizIndex(index)}
              />
            ))}
          </View>
        </Section>

        <Section title="Cards">
          <Row>
            <Swatch label="curriculum / no progress / no image">
              <View style={{ width: 220 }}>
                <CurriculumCard
                  category="Reading"
                  title="Foundations of Phonics and Early Reading"
                  meta="3 GRADES · 12 LEVELS · 38 HOURS"
                  onPress={() => {}}
                />
              </View>
            </Swatch>
            <Swatch label="curriculum / progress 62% / no image">
              <View style={{ width: 220 }}>
                <CurriculumCard
                  category="Math"
                  title="Numbers, Operations and Problem Solving"
                  meta="4 GRADES · 16 LEVELS · 52 HOURS"
                  progress={0.62}
                  onPress={() => {}}
                />
              </View>
            </Swatch>
          </Row>
          <Row>
            <Swatch label="continue learning row / chevron only">
              <View style={{ width: 320 }}>
                <ContinueLearningRow
                  title="Fractions and Decimals"
                  progress={0.62}
                  meta="62% · LESSON 10 OF 16"
                  onPress={() => {}}
                />
              </View>
            </Swatch>
          </Row>
          <Row>
            <Swatch label="continue learning row / status done">
              <View style={{ width: 320 }}>
                <ContinueLearningRow
                  title="Intro Video: Fractions"
                  progress={1}
                  meta="100% · LESSON 9 OF 16"
                  trailing={{ status: 'done' }}
                  onPress={() => {}}
                />
              </View>
            </Swatch>
            <Swatch label="continue learning row / status inProgress">
              <View style={{ width: 320 }}>
                <ContinueLearningRow
                  title="Practice: Mixed Numbers"
                  progress={0.4}
                  meta="40% · LESSON 10 OF 16"
                  trailing={{ status: 'inProgress' }}
                  onPress={() => {}}
                />
              </View>
            </Swatch>
            <Swatch label="continue learning row / CTA pill">
              <View style={{ width: 320 }}>
                <ContinueLearningRow
                  title="Quiz: Fractions Review"
                  trailing={{ ctaLabel: 'Continue' }}
                  onPress={() => {}}
                />
              </View>
            </Swatch>
          </Row>
          <Row>
            <Swatch label="continue learning row / long English title (wrap test)">
              <View style={{ width: 320 }}>
                <ContinueLearningRow
                  title="Animation: No plan vs clear vision — why direction matters for a growing business"
                  progress={0.75}
                  meta="75% · LESSON 5 OF 12"
                  onPress={() => {}}
                />
              </View>
            </Swatch>
          </Row>
          {/* Khmer on purpose, unlike the rest of this gallery: Khmer has no
              spaces between words and stacks vowels above and below the
              line, so an ASCII title can't show clipping or a missed break. */}
          <Row>
            <Swatch label="continue learning row / long Khmer title (wrap test)">
              <View style={{ width: 320 }}>
                <ContinueLearningRow
                  title="វីដេអូ៖ ហេតុអ្វីបានជាទិសដៅសំខាន់សម្រាប់អាជីវកម្មដែលកំពុងរីកចម្រើន"
                  progress={0.5}
                  meta="50% · LESSON 8 OF 14"
                  onPress={() => {}}
                />
              </View>
            </Swatch>
          </Row>
        </Section>

        <Section title="Toast + offline banner">
          <Row>
            <AppButton
              variant="secondary"
              size="sm"
              label="Trigger success toast"
              onPress={() => showToast('success')}
            />
            <AppButton
              variant="secondary"
              size="sm"
              label="Trigger error toast (Retry)"
              onPress={() => showToast('error')}
            />
            <AppButton
              variant="secondary"
              size="sm"
              label={
                offlineVisible ? 'Hide offline banner' : 'Show offline banner'
              }
              onPress={() => setOfflineVisible(v => !v)}
            />
          </Row>
          <OfflineBanner visible={offlineVisible} />
        </Section>
        <Section title="Teacher">
          <TeacherGallery />
        </Section>
      </ScrollView>

      <Toast
        visible={toastVisible}
        type={toastType}
        message={
          toastType === 'success'
            ? 'Progress saved.'
            : 'Could not save progress.'
        }
        actionLabel={toastType === 'error' ? 'Retry' : undefined}
        onAction={
          toastType === 'error' ? () => setToastVisible(false) : undefined
        }
        onDismiss={() => setToastVisible(false)}
      />
    </View>
  );
}
