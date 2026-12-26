import { ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { useTheme } from 'styled-components/native';

import { cardLabel } from '@/components/cardLabel';
import PageCard from '@/components/ui/PageCard';
import ProgressBar from '@/components/ui/ProgressBar';
import SkeletonBlock from '@/components/ui/SkeletonBlock';
import useBarHeight from '@/components/ui/useBarHeight';
import usePageText from '@/components/ui/usePageText';
import type { TeacherClass } from '@/models';
import { useAppDispatch, useAppSelector } from '@/redux';
import { getSelectedLanguage, SettingActions } from '@/redux/slices';
import { useDesign, type TeacherAnswer } from '@/services';

import { initials, scriptLanguage, shownName } from '../Teacher/logic/people';
import { lessonShare, lessonsText, percentText } from '../Teacher/logic/results';
import { lastActiveWord, reasonText } from '../Teacher/logic/words';
import {
  ChoiceChips,
  ClassChoice,
  LearnerAvatar,
  ListCard,
  ListRow,
  ModuleChoice,
  PageHeading,
  RESULT_KEYS,
  ResultTag,
  StatCard,
  StatRow,
  TeacherPage,
  TextLink,
  useSmallSize,
  type ModuleOption,
} from '../Teacher/parts';

// The teacher's shared parts in every state, with invented learners. The two
// switches at the top change the design and the language of the whole app.

const LEARNERS = [
  { studentid: 'g-1', firstname: 'Testa', username: 'testa.k', done: 6, days: 0 },
  { studentid: 'g-2', firstname: 'សុខា', username: 'sokha.m', done: 7, days: 1 },
  { studentid: 'g-3', firstname: '', username: 'mock.a', done: 0, days: null },
  {
    studentid: 'g-4',
    firstname: 'Maximiliana-Alexandrina Featherstonehaugh',
    username: 'maximiliana.alexandrina.featherstonehaugh',
    done: 12,
    days: 9,
  },
  { studentid: 'g-5', firstname: 'ចាន់ដារ៉ាវិសិដ្ឋសិរីមង្គល', username: 'chandara.v', done: 5, days: 40 },
];

const CLASSES: TeacherClass[] = [
  { standardid: 'a', standardname: 'Class 1A', learners: 24 },
  { standardid: 'b', standardname: 'ថ្នាក់ទី ២ក', learners: 1 },
  { standardid: 'c', standardname: 'Evening group for adults who work in the daytime', learners: 200 },
];

const moduleOf = (levelid: string, levelname: string, km: string, gradeid: string): ModuleOption => ({
  levelid,
  levelname,
  levelorder: 1,
  contentlanguage: 'en',
  translations: { km: { levelname: km } },
  grade: { gradeid, gradename: `Grade ${gradeid}` },
  curriculum: { curriculumid: 'n', curriculumname: 'Numbers' },
});
const MODULES = [
  moduleOf('1', 'Numbers to ten', 'លេខដល់ដប់', '1'),
  moduleOf('2', 'Adding', 'ការបូក', '1'),
  moduleOf('3', 'Taking away, with stories about the market', 'ការដក', '2'),
];

const NOW = new Date('2026-12-26T12:00:00Z');
const ago = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();

function Label({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <Text style={{ fontSize: 11, color: theme.colors.onSurfaceVariant, marginTop: 8 }}>
      {children}
    </Text>
  );
}

function Learner({ learner }: { learner: (typeof LEARNERS)[number] }) {
  const { t } = useTranslation();
  const language = useAppSelector(getSelectedLanguage);
  const { name, username } = shownName(learner);
  const { text: nameText } = usePageText(scriptLanguage(name));
  const { text, theme } = usePageText();
  const small = useSmallSize();
  const barHeight = useBarHeight();
  const lastactive = learner.days === null ? null : ago(learner.days);
  const when = lastActiveWord(lastactive, NOW, t, language);
  const lessons = lessonsText(learner.done, 12, t);
  const reason =
    learner.days !== null && learner.days > 6
      ? reasonText({ reason: 'inactive', days: learner.days }, lastactive, NOW, t)
      : null;
  const muted = text('body', 'normal', small, theme.colors.onSurfaceVariant, 18);
  return (
    <ListRow
      testID={`teacher-gallery-row-${learner.studentid}`}
      spoken={cardLabel(name, username, when, lessons, reason)}
      leading={<LearnerAvatar learner={learner} />}
      onPress={() => undefined}
      arrow={false}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 6 }}>
        <Text
          style={[
            nameText('body', 'semi', 15, theme.colors.onBackground, 21),
            { flexShrink: 1, maxWidth: '100%' },
          ]}>
          {name}
        </Text>
        {/* A long name or username breaks instead of leaving the row. */}
        {username && <Text style={[muted, { flexShrink: 1, maxWidth: '100%' }]}>{username}</Text>}
        <Text style={[muted, { marginLeft: 'auto' }]}>{when}</Text>
      </View>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          columnGap: 12,
          marginTop: 5,
        }}>
        <View style={{ flexGrow: 1, flexBasis: 80 }}>
          <ProgressBar progress={lessonShare(learner.done, 12).progress} height={barHeight(6)} />
        </View>
        <Text style={muted}>{lessons}</Text>
      </View>
      {reason && <Text style={muted}>{reason}</Text>}
    </ListRow>
  );
}

function Result({ name, tries, best, state }: { name: string; tries: number; best: number; state: 'passed' | 'notYet' | 'notTried' }) {
  const { t } = useTranslation();
  const { text: nameText } = usePageText(scriptLanguage(name));
  const { text, theme } = usePageText();
  const small = useSmallSize();
  const sub = state === 'notTried' ? t('teacher.noResult') : t('teacher.tries', { count: tries });
  const percent = state === 'notTried' ? '' : percentText(best);
  return (
    <ListRow
      spoken={cardLabel(name, sub, percent, t(RESULT_KEYS[state]))}
      leading={<LearnerAvatar learner={{ studentid: name, firstname: name, username: name }} />}
      trailing={
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'flex-end',
            columnGap: 12,
          }}>
          <Text style={text('body', 'bold', 15, theme.colors.onBackground, 21)}>{percent}</Text>
          <View style={{ minWidth: 86, maxWidth: '100%' }}>
            <ResultTag state={state} />
          </View>
        </View>
      }>
      <Text style={nameText('body', 'semi', 15, theme.colors.onBackground, 21)}>{name}</Text>
      <Text style={text('body', 'normal', small, theme.colors.onSurfaceVariant, 18)}>{sub}</Text>
    </ListRow>
  );
}

function Plain({ children }: { children: string }) {
  const { text, theme } = usePageText(scriptLanguage(children));
  return (
    <Text style={text('body', 'normal', 15, theme.colors.onBackground, 21)}>{children}</Text>
  );
}

const answerOf = (extra: Partial<TeacherAnswer<{ asof: string }>>): TeacherAnswer<{ asof: string }> => ({
  now: NOW,
  loading: false,
  refreshing: false,
  stale: false,
  unavailable: null,
  gone: false,
  refresh: async () => undefined,
  ...extra,
});
const DATA = { asof: '2026-12-26T03:42:00.000Z' };
const STATES: Array<[string, TeacherAnswer<{ asof: string }>, boolean]> = [
  ['loading', answerOf({ loading: true }), false],
  ['answer', answerOf({ data: DATA, savedAt: NOW.getTime() }), false],
  ['stale', answerOf({ data: DATA, savedAt: Date.parse('2026-12-20T03:42:00Z'), stale: true }), false],
  ['no connection', answerOf({ unavailable: 'needsConnection' }), false],
  ['cannot be shown (detail page)', answerOf({ unavailable: 'unavailable' }), true],
  ['gone (detail page)', answerOf({ unavailable: 'unavailable', gone: true }), true],
];

export default function TeacherGallery() {
  const { t } = useTranslation();
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const { isCorporate } = useDesign();
  const language = useAppSelector(getSelectedLanguage);
  const [classId, setClassId] = useState('a');
  const [levelId, setLevelId] = useState('2');
  const [sort, setSort] = useState('name');
  const [filter, setFilter] = useState('all');
  const current = CLASSES.find(c => c.standardid === classId);

  return (
    <View testID="teacher-gallery" style={{ gap: 14 }}>
      <ChoiceChips
        testID="gallery-design"
        label="Design"
        options={[{ id: 'kids', label: 'Kids' }, { id: 'corporate', label: 'Corporate' }]}
        value={isCorporate ? 'corporate' : 'kids'}
        onChange={id => dispatch(SettingActions.changeThemeAction(id))}
      />
      <ChoiceChips
        testID="gallery-language"
        label="Language"
        options={[{ id: 'en', label: 'English' }, { id: 'km', label: 'ខ្មែរ' }]}
        value={language === 'en' ? 'en' : 'km'}
        onChange={id => dispatch(SettingActions.changeLanguageAction(id))}
      />

      <Label>ClassChoice: field, compact with words, one class</Label>
      <View style={{ maxWidth: 420 }}>
        <ClassChoice testID="gallery-class" classes={CLASSES} current={current} onChoose={setClassId} variant="field" />
      </View>
      <ClassChoice
        testID="gallery-class-compact"
        classes={CLASSES}
        current={current}
        onChoose={setClassId}
        variant="compact"
        aside={<Plain>{t('teacher.countLearners', { count: current?.learners ?? 0 })}</Plain>}
      />
      <ClassChoice testID="gallery-class-one" classes={[CLASSES[0]]} current={CLASSES[0]} onChoose={() => undefined} variant="field" />

      <Label>ModuleChoice: two grades</Label>
      <ModuleChoice
        testID="gallery-module"
        modules={MODULES}
        current={MODULES.find(m => m.levelid === levelId)}
        onChoose={setLevelId}
      />

      <Label>StatRow</Label>
      <StatRow testID="gallery-stats">
        <StatCard value="24" label={t('teacher.stat.learners', { count: 24 })} />
        <StatCard value="18" label={t('teacher.stat.active', { days: 7 })} />
        <StatCard value="42%" label={t('teacher.stat.done')} />
      </StatRow>

      <Label>PageHeading, TextLink</Label>
      <PageHeading title={t('teacher.look.title')} link={{ label: t('teacher.look.seeAll', { count: 8 }), onPress: () => undefined }} />
      <PageHeading title={t('teacher.questions.title')} note={t('teacher.questions.note')} />
      <TextLink label={t('teacher.showAll', { count: 34 })} onPress={() => undefined} />

      <Label>ChoiceChips: sort, filter</Label>
      <ChoiceChips
        testID="gallery-sort"
        label={t('teacher.sort.by')}
        options={(['name', 'look', 'progress', 'active'] as const).map(id => ({ id, label: t(`teacher.sort.${id}`) }))}
        value={sort}
        onChange={setSort}
      />
      <ChoiceChips
        testID="gallery-filter"
        label={t('teacher.filter.by')}
        options={[
          { id: 'all', label: t('teacher.filter.all', { count: 24 }) },
          { id: 'passed', label: t('teacher.filter.passed', { count: 9 }) },
          { id: 'notYet', label: t('teacher.filter.notYet', { count: 8 }) },
          { id: 'notTried', label: t('teacher.filter.notTried', { count: 7 }) },
        ]}
        value={filter}
        onChange={setFilter}
      />

      <Label>ListCard with pressable rows and LearnerAvatar</Label>
      <ListCard testID="gallery-learners">
        {LEARNERS.map(learner => (
          <Learner key={learner.studentid} learner={learner} />
        ))}
      </ListCard>
      <Label>{`Initials: ${LEARNERS.map(initials).join(' ')}`}</Label>

      <Label>ResultTag in rows that lead nowhere</Label>
      <ListCard testID="gallery-results">
        <Result name="Testa" tries={1} best={95} state="passed" />
        <Result name="សុខា" tries={2} best={60} state="notYet" />
        <Result name="Mocka" tries={0} best={0} state="notTried" />
      </ListCard>

      <Label>One row, and a row with an arrow</Label>
      <ListCard>
        <ListRow spoken={t('teacher.look.none')}>
          <Plain>{t('teacher.look.none')}</Plain>
        </ListRow>
      </ListCard>
      <ListCard>
        <ListRow spoken={t('teacher.scores.nobody')} onPress={() => undefined}>
          <Plain>{t('teacher.scores.nobody')}</Plain>
        </ListRow>
      </ListCard>

      {STATES.map(([name, answer, detail], index) => (
        <View key={name}>
          <Label>{`TeacherPage: ${name}`}</Label>
          <View
            testID={`gallery-state-${index}`}
            style={{ height: 460, borderWidth: 1, borderColor: theme.colors.divider }}>
            <TeacherPage
              title={t(isCorporate ? 'teacher.nav.cohort' : 'teacher.nav.class')}
              hasHeader={detail}
              answer={answer}
              onBack={detail ? () => undefined : undefined}
              skeleton={
                <>
                  <SkeletonBlock width="100%" height={52} />
                  <PageCard padding={14} style={{ gap: 10 }}>
                    <SkeletonBlock width="60%" height={16} />
                    <SkeletonBlock width="40%" height={12} tone="light" />
                  </PageCard>
                </>
              }>
              {() => (
                <PageCard padding={14}>
                  <Plain>{t('teacher.look.none')}</Plain>
                </PageCard>
              )}
            </TeacherPage>
          </View>
        </View>
      ))}
    </View>
  );
}
