import { router } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useTheme } from 'styled-components/native';

import { HIDE_FROM_SCREEN_READERS } from '@/components/ui/a11yHidden';
import SkeletonBlock from '@/components/ui/SkeletonBlock';
import type { TeacherModuleAnswer, TeacherOverviewModule } from '@/models';
import type { TeacherAnswer } from '@/services';

import ModuleChoice from '../parts/ModuleChoice';
import { useSmallSize } from '../parts/sizes';
import Spoken from '../parts/Spoken';
import TextLink from '../parts/TextLink';
import useContentName from '../scores/useContentName';
import Words from '../scores/Words';
import { gridColumns } from './gridLogic';
import ModuleGrid from './ModuleGrid';

/** What the marks of the table mean. */
function Legend() {
  const { t } = useTranslation();
  const theme = useTheme();
  const small = useSmallSize();
  return (
    <View
      testID="glance-legend"
      style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
        <MaterialIcons
          {...HIDE_FROM_SCREEN_READERS}
          name="check"
          size={18}
          color={theme.colors.successText}
        />
        <Words size={small} line={18} weight="semi">
          {t('teacher.passed')}
        </Words>
      </View>
      <Words size={small} line={18} weight="semi" color="warning">
        {`60% ${t('teacher.grid.best')}`}
      </Words>
      <Words size={small} line={18} weight="semi" color="soft">
        {`– ${t('teacher.notTried')}`}
      </Words>
    </View>
  );
}

function Skeleton() {
  return (
    <View style={{ gap: 10 }}>
      {[0, 1, 2, 3, 4, 5].map(i => (
        <SkeletonBlock key={i} width="100%" height={40} tone={i ? 'light' : 'dark'} />
      ))}
    </View>
  );
}

/**
 * A module's table, with its heading and legend. While the module loads, grey
 * rows; when it cannot be had, a line with Retry. The rest of the page stays.
 */
export default function ModuleGlance({
  classId,
  modules,
  current,
  onChoose,
  answer,
  onLearner,
}: {
  classId: string;
  modules: readonly TeacherOverviewModule[];
  current?: TeacherOverviewModule;
  onChoose: (levelid: string) => void;
  answer: TeacherAnswer<TeacherModuleAnswer>;
  onLearner: (studentid: string) => void;
}) {
  const { t } = useTranslation();
  const contentName = useContentName();
  const levelid = current?.levelid;
  // The width of the place the table stands in: kept while one module's table
  // gives way to another's, so that the columns do not start narrow again.
  const [placeWidth, setPlaceWidth] = useState(0);
  const lesson = useCallback(
    (lessonid: string) => router.navigate(`/teacher/scores/${lessonid}`),
    [],
  );
  const quiz = useCallback(
    () => router.navigate(`/teacher/scores/module/${levelid}`),
    [levelid],
  );

  if (!current) {
    return (
      <Words size={15} line={21}>
        {t('teacher.learner.noModules')}
      </Words>
    );
  }
  const { data, unavailable } = answer;
  // With no quiz there is nothing to mark: a sentence, and no legend.
  const noQuiz = !!data && gridColumns(data).length === 0;
  return (
    <View testID="teacher-glance" style={{ gap: 12 }}>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          columnGap: 18,
          rowGap: 4,
        }}>
        <ModuleChoice
          variant="heading"
          testID="glance-module"
          modules={modules}
          current={current}
          onChoose={onChoose}
        />
        {!noQuiz && <Legend />}
      </View>
      <View testID="glance-place" onLayout={e => setPlaceWidth(e.nativeEvent.layout.width)}>
        {noQuiz ? (
          <View testID="glance-no-quiz">
            <Words size={15} line={21}>
              {t('teacher.grid.noQuiz')}
            </Words>
          </View>
        ) : data ? (
          <ModuleGrid
            // Another class or module starts at ten learners, scrolled to the start.
            key={`${classId}/${levelid}`}
            module={data}
            tableWidth={placeWidth - 2}
            label={contentName(current, 'levelname').text}
            onLearner={onLearner}
            onLesson={lesson}
            onModuleQuiz={quiz}
          />
        ) : unavailable ? (
          <View
            testID="glance-unavailable"
            style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 }}>
            <View accessibilityLiveRegion="polite" style={{ flexShrink: 1 }}>
              <Words size={15} line={21}>
                {t(`screen.offline.${unavailable}`)}
              </Words>
            </View>
            <TextLink
              testID="glance-retry"
              label={t('screen.myProgress.retry')}
              onPress={answer.refresh}
            />
          </View>
        ) : (
          <Spoken testID="glance-loading" sentence={t('teacher.loading')}>
            <Skeleton />
          </Spoken>
        )}
      </View>
    </View>
  );
}
