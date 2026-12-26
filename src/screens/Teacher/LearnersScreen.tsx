import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FlatList,
  ListRenderItemInfo,
  Platform,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useTheme } from 'styled-components/native';

import { VISUALLY_HIDDEN } from '@/components/ui/a11yHidden';
import AppTextField from '@/components/ui/AppTextField';
import PageCard from '@/components/ui/PageCard';
import SkeletonBlock from '@/components/ui/SkeletonBlock';
import usePageText from '@/components/ui/usePageText';
import type { TeacherOverviewLearner } from '@/models';
import { useAppDispatch, useAppSelector } from '@/redux';
import { getTeacherChoice, TeacherChoiceActions, type TeacherSort } from '@/redux/slices';
import { useDesign, useTeacherClass, useTeacherOverview } from '@/services';

import ClassMessage from './learners/ClassMessage';
import LearnerRow from './learners/LearnerRow';
import { oneLineRows } from './learners/oneLineRows';
import SayFound from './learners/SayFound';
import { openLearner } from './learners/openLearner';
import { onShowEverybody } from './learners/showEverybody';
import useDay from './learners/useDay';
import useStartAtTop from './learners/useStartAtTop';
import { orderNote, searchLearners, sortLearners } from './logic/order';
import { lessonsColumnText } from './logic/results';
import {
  AsOfLine,
  ChoiceChips,
  ClassChoice,
  ListRowFrame,
  PageTitle,
  pageState,
  SavedNote,
  usePageFrame,
  useRefreshControl,
  useSmallSize,
} from './parts';

const SORTS: readonly TeacherSort[] = ['name', 'look', 'progress', 'active'];
const COLUMN = { width: '100%', maxWidth: 1120, alignSelf: 'center' } as const;
const NOBODY: TeacherOverviewLearner[] = [];

const keyOf = (learner: TeacherOverviewLearner) => learner.studentid;

function Skeleton() {
  return (
    <>
      <SkeletonBlock width="30%" height={14} />
      <SkeletonBlock width="100%" height={44} />
      <PageCard padding={14} style={{ gap: 12 }}>
        {[0, 1, 2, 3].map(i => (
          <View key={i} style={{ gap: 6 }}>
            <SkeletonBlock width="50%" height={16} />
            <SkeletonBlock width="90%" height={8} tone="light" />
          </View>
        ))}
      </PageCard>
    </>
  );
}

export default function LearnersScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { isCorporate } = useDesign();
  const frame = usePageFrame();
  const { fontScale } = useWindowDimensions();
  const wideRows = oneLineRows(frame.wide, fontScale);
  const { text, theme: textTheme } = usePageText();
  const small = useSmallSize();
  const { answer: classList, classes, current, choose } = useTeacherClass();
  const answer = useTeacherOverview();
  const data = answer.data;
  const { sort } = useAppSelector(getTeacherChoice);
  const refreshControl = useRefreshControl(answer.refresh);
  const now = useDay(answer.now);
  const list = useRef<FlatList<TeacherOverviewLearner>>(null);

  // The words searched for belong to the class they were typed in.
  const [query, setQuery] = useState('');
  const [queryClass, setQueryClass] = useState(current?.standardid);
  if (current && current.standardid !== queryClass) {
    setQueryClass(current.standardid);
    if (queryClass !== undefined) setQuery('');
  }
  // Another class, another order and "See all" start at the top.
  const startAtTop = useStartAtTop(() =>
    list.current?.scrollToOffset({ offset: 0, animated: false }),
  );
  useEffect(() => startAtTop(), [current?.standardid, sort, startAtTop]);
  useEffect(
    () =>
      onShowEverybody(() => {
        setQuery('');
        startAtTop();
      }),
    [startAtTop],
  );

  const learners = data?.learners ?? NOBODY;
  const sorted = useMemo(() => sortLearners(learners, sort), [learners, sort]);
  const found = useMemo(() => searchLearners(sorted, query), [sorted, query]);

  const chooseSort = useCallback(
    (next: TeacherSort) => dispatch(TeacherChoiceActions.chooseSort(next)),
    [dispatch],
  );

  // The whole class's, so that a search moves no column.
  const lessonsColumn = lessonsColumnText(learners, t);

  const count = found.length;
  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<TeacherOverviewLearner>) => (
      <View style={COLUMN}>
        <ListRowFrame index={index} count={count}>
          <LearnerRow
            learner={item}
            showReason={sort === 'look'}
            wide={wideRows}
            lessonsColumn={lessonsColumn}
            now={now}
            onOpen={openLearner}
          />
        </ListRowFrame>
      </View>
    ),
    [count, sort, wideRows, lessonsColumn, now],
  );

  const noClasses = classList.data?.classes.length === 0;
  const empty = !!data && learners.length === 0;
  const listed = !!data && !empty;
  const searching = query.trim() !== '';
  const nothingFound = listed && searching && count === 0;
  const orderKey = orderNote(sort, learners);
  const result = nothingFound
    ? t('teacher.learners.noMatch', { text: query.trim() })
    : listed && searching
      ? t('teacher.countLearners', { count })
      : '';

  // An element, not a component: the search field must stay the same one while
  // the list changes, or it would lose its focus and a half-typed syllable.
  const header = (
    <View style={[COLUMN, { gap: 14, marginBottom: 14 }]}>
      <PageTitle title={t('teacher.nav.learners')} />
      <SavedNote answer={answer} />
      {noClasses && (
        <ClassMessage
          testID="teacher-no-classes"
          text={t(isCorporate ? 'teacher.noCohorts' : 'teacher.noClasses')}
        />
      )}
      {!noClasses && current && (
        <View>
          <ClassChoice classes={classes} current={current} onChoose={choose} variant="compact" />
          {listed && (
            <Text
              testID="teacher-learners-count"
              style={text('body', 'normal', small, textTheme.colors.onSurfaceVariant, 18)}>
              {[
                t('teacher.countLearners', { count: learners.length }),
                orderKey && t(orderKey),
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          )}
        </View>
      )}
      {empty && (
        <ClassMessage
          testID="teacher-class-empty"
          text={t(isCorporate ? 'teacher.learners.emptyCohort' : 'teacher.learners.emptyClass')}
        />
      )}
      {listed && (
        <AppTextField
          testID="teacher-search"
          variant="search"
          value={query}
          onChangeText={setQuery}
          placeholder={t('teacher.learners.search')}
          accessibilityLabel={t('teacher.learners.search')}
        />
      )}
      {listed && (
        <ChoiceChips
          testID="teacher-sort"
          label={t('teacher.sort.by')}
          options={SORTS.map(id => ({ id, label: t(`teacher.sort.${id}`) }))}
          value={sort}
          onChange={chooseSort}
        />
      )}
      {/* Always there, so that a browser's screen reader hears it change: how
          many were found, unseen, or that nobody was, for all to see. A phone's
          is told by SayFound, and here it would be told twice. */}
      <Text
        testID="teacher-search-result"
        accessibilityLiveRegion={Platform.OS === 'web' ? 'polite' : 'none'}
        style={
          nothingFound
            ? text('body', 'normal', 15, textTheme.colors.onBackground, 22)
            : VISUALLY_HIDDEN
        }>
        {result}
      </Text>
      <SayFound typed={query} result={result} />
    </View>
  );

  const state = pageState(answer, {
    skeleton: <Skeleton />,
    loadingWord: t('teacher.loading'),
  });

  return (
    <FlatList
      ref={list}
      testID="teacher-learners"
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={{ flexGrow: 1, padding: frame.scroll.padding }}
      data={listed ? found : NOBODY}
      keyExtractor={keyOf}
      renderItem={renderItem}
      ListHeaderComponent={header}
      ListFooterComponent={
        <View style={[COLUMN, { flexGrow: 1, gap: 14, paddingTop: data ? 14 : 0 }]}>
          {state}
          <AsOfLine answer={answer} />
        </View>
      }
      ListFooterComponentStyle={{ flexGrow: 1 }}
      keyboardShouldPersistTaps="handled"
      // A field that scrolls out of sight keeps its focus and the keyboard.
      removeClippedSubviews={false}
      refreshControl={refreshControl}
    />
  );
}
