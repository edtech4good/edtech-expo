import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';

import PageCard from '@/components/ui/PageCard';
import SkeletonBlock from '@/components/ui/SkeletonBlock';
import { useAppDispatch, useAppSelector } from '@/redux';
import { getSelectedLanguage, TeacherChoiceActions } from '@/redux/slices';
import {
  useDesign,
  useTeacherClass,
  useTeacherModule,
  useTeacherModuleChoice,
  useTeacherOverview,
} from '@/services';

import ModuleGlance from './glance/ModuleGlance';
import NewEarned, { newEarned } from './glance/NewEarned';

import ClassMessage from './learners/ClassMessage';
import { openLearner } from './learners/openLearner';
import { showEverybody } from './learners/showEverybody';
import { needsLook } from './logic/order';
import ClassStats from './myClass/ClassStats';
import LastDays from './myClass/LastDays';
import NeedsALook from './myClass/NeedsALook';
import { ClassChoice, TeacherPage, usePageFrame } from './parts';
import useWithModule from './useWithModule';

/** Who needs a look: the first three, and "See all" for the rest. */
const SHORT = 3;
/** From this width of the window the lists stand beside the module's table. */
const BESIDE = 1100;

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
  const language = useAppSelector(getSelectedLanguage);
  const dispatch = useAppDispatch();
  const { isCorporate } = useDesign();
  const { width } = useWindowDimensions();
  const { wide } = usePageFrame();
  const { answer: classList, classes, current, choose } = useTeacherClass();
  const overviewAnswer = useTeacherOverview();
  const data = overviewAnswer.data;
  const { current: module, choose: chooseModule } = useTeacherModuleChoice(data?.modules);
  // The table is for wide windows: a phone does not ask for the module.
  const moduleAnswer = useTeacherModule(wide ? module?.levelid : undefined);
  const answer = useWithModule(overviewAnswer, overviewAnswer, moduleAnswer);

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
        {overview => {
          if (empty) {
            return (
              <ClassMessage
                testID="teacher-class-empty"
                text={t(
                  isCorporate ? 'teacher.learners.emptyCohort' : 'teacher.learners.emptyClass',
                )}
              />
            );
          }
          const link = look.length > SHORT;
          const needs = (
            <NeedsALook
              learners={look}
              everybody={overview.learners}
              length={SHORT}
              link={link}
              now={answer.now}
              onOpen={openLearner}
              onSeeAll={seeAll}
            />
          );
          if (!wide) {
            return (
              <View style={{ gap: 14 }}>
                {needs}
                <LastDays recent={overview.recent} />
              </View>
            );
          }
          const beside = width >= BESIDE;
          const earned = newEarned(overview, t, language).length > 0;
          const lists = earned && (
            <NewEarned overview={overview} onOpen={openLearner} besideLink={!beside && link} />
          );
          const column = beside
            ? { width: isCorporate ? 290 : 330, gap: 18 }
            : { flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: 20 };
          const half = { flex: 1, minWidth: 0, gap: 18 };
          return (
            <View
              style={{
                flexDirection: beside ? 'row' : 'column',
                alignItems: beside ? 'flex-start' : 'stretch',
                gap: 20,
              }}>
              <View style={beside ? { flex: 1, minWidth: 0 } : undefined}>
                <ModuleGlance
                  classId={current?.standardid ?? ''}
                  modules={overview.modules}
                  current={module}
                  onChoose={chooseModule}
                  answer={moduleAnswer}
                  onLearner={openLearner}
                />
              </View>
              <View testID={beside ? 'glance-side' : 'glance-below'} style={column}>
                {beside ? (
                  <>
                    {needs}
                    <LastDays recent={overview.recent} />
                    {lists}
                  </>
                ) : (
                  <>
                    <View style={half}>
                      {needs}
                      {earned && <LastDays recent={overview.recent} />}
                    </View>
                    <View style={half}>
                      {earned ? (
                        lists
                      ) : (
                        <LastDays recent={overview.recent} besideLink={link} />
                      )}
                    </View>
                  </>
                )}
              </View>
            </View>
          );
        }}
      </TeacherPage>
    </View>
  );
}
