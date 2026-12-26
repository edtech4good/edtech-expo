import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { router } from 'expo-router';

import PageCard from '@/components/ui/PageCard';
import SkeletonBlock from '@/components/ui/SkeletonBlock';
import { useAppDispatch } from '@/redux';
import { TeacherChoiceActions } from '@/redux/slices';
import { useDesign, useTeacherClass, useTeacherOverview } from '@/services';

import ClassMessage from './learners/ClassMessage';
import { openLearner } from './learners/openLearner';
import { showEverybody } from './learners/showEverybody';
import { needsLook } from './logic/order';
import ClassStats from './myClass/ClassStats';
import LastDays from './myClass/LastDays';
import NeedsALook from './myClass/NeedsALook';
import { ClassChoice, TeacherPage, usePageFrame } from './parts';

/** On a phone the list is short; a wide window has room for more. */
const SHORT = 3;
const LONG = 8;

function Skeleton() {
  return (
    <>
      <SkeletonBlock width="100%" height={52} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[0, 1, 2].map(i => (
          <PageCard key={i} padding={12} style={{ flex: 1, gap: 8 }}>
            <SkeletonBlock width="50%" height={24} />
            <SkeletonBlock width="80%" height={12} tone="light" />
          </PageCard>
        ))}
      </View>
      <PageCard padding={14} style={{ gap: 12 }}>
        <SkeletonBlock width="60%" height={16} />
        <SkeletonBlock width="40%" height={12} tone="light" />
        <SkeletonBlock width="70%" height={16} />
        <SkeletonBlock width="30%" height={12} tone="light" />
      </PageCard>
    </>
  );
}

export default function MyClassScreen() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { isCorporate } = useDesign();
  const { wide } = usePageFrame();
  const { answer: classList, classes, current, choose } = useTeacherClass();
  const answer = useTeacherOverview();
  const data = answer.data;

  const look = useMemo(() => needsLook(data?.learners ?? []), [data]);
  const seeAll = useCallback(() => {
    dispatch(TeacherChoiceActions.chooseSort('look'));
    showEverybody();
    router.navigate('/teacher/learners');
  }, [dispatch]);

  const empty = data?.totals.learners === 0;
  const noClasses = classList.data?.classes.length === 0;

  return (
    <View testID="teacher-my-class" style={{ flex: 1 }}>
      <TeacherPage
        title={t(isCorporate ? 'teacher.nav.cohort' : 'teacher.nav.class')}
        answer={answer}
        skeleton={<Skeleton />}
        above={
          noClasses ? (
            <ClassMessage
              testID="teacher-no-classes"
              text={t(isCorporate ? 'teacher.noCohorts' : 'teacher.noClasses')}
            />
          ) : current ? (
            // One shape for both widths, so the chooser stays the same node.
            <View
              style={{
                flexDirection: wide ? 'row' : 'column',
                flexWrap: wide ? 'wrap' : 'nowrap',
                alignItems: 'stretch',
                gap: wide ? 16 : 14,
              }}>
              <View style={wide ? { width: 250, maxWidth: '100%', justifyContent: 'center' } : undefined}>
                <ClassChoice classes={classes} current={current} onChoose={choose} variant="field" />
              </View>
              {data && !empty && (
                <View style={wide ? { flexGrow: 1, flexShrink: 1, flexBasis: 320 } : undefined}>
                  <ClassStats totals={data.totals} days={data.recent.days} />
                </View>
              )}
            </View>
          ) : undefined
        }>
        {overview =>
          empty ? (
            <ClassMessage
              testID="teacher-class-empty"
              text={t(
                isCorporate ? 'teacher.learners.emptyCohort' : 'teacher.learners.emptyClass',
              )}
            />
          ) : (
            <View
              style={{
                flexDirection: wide ? 'row' : 'column',
                flexWrap: wide ? 'wrap' : 'nowrap',
                alignItems: wide ? 'flex-start' : 'stretch',
                gap: wide ? 20 : 14,
              }}>
              <View style={wide ? { flexGrow: 3, flexShrink: 1, flexBasis: 340 } : undefined}>
                <NeedsALook
                  learners={look}
                  length={wide ? LONG : SHORT}
                  link={look.length > SHORT}
                  now={answer.now}
                  onOpen={openLearner}
                  onSeeAll={seeAll}
                />
              </View>
              <View style={wide ? { flexGrow: 2, flexShrink: 1, flexBasis: 260 } : undefined}>
                <LastDays recent={overview.recent} besideLink={wide && look.length > SHORT} />
              </View>
            </View>
          )
        }
      </TeacherPage>
    </View>
  );
}
