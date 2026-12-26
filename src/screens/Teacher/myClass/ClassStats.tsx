import { useTranslation } from 'react-i18next';

import type { TeacherOverviewAnswer } from '@/models';

import { lessonShare, percentText } from '../logic/results';
import { StatCard, StatRow } from '../parts';

/** The days the overview counts over, for the words that stand before it. */
const DAYS = 7;

/**
 * How the class is doing, in three numbers. Without `totals` (they are on the
 * way) the cards stand grey, each the size it will be.
 */
export default function ClassStats({
  totals,
  days = DAYS,
}: {
  totals?: TeacherOverviewAnswer['totals'];
  days?: number;
}) {
  const { t } = useTranslation();
  const placeholder = !totals;
  const { percent } = lessonShare(totals?.lessonsCompleted ?? 0, totals?.lessonsTotal ?? 0);
  // Any number of a usual length, for the size of the grey block.
  const value = (n: number | undefined) => String(n ?? 24);
  return (
    <StatRow testID="teacher-class-stats">
      <StatCard
        testID="teacher-stat-learners"
        placeholder={placeholder}
        value={value(totals?.learners)}
        label={t('teacher.stat.learners', { count: totals?.learners ?? 24 })}
      />
      <StatCard
        testID="teacher-stat-active"
        placeholder={placeholder}
        value={value(totals?.active)}
        label={t('teacher.stat.active', { days })}
      />
      <StatCard
        testID="teacher-stat-done"
        placeholder={placeholder}
        value={placeholder ? '50%' : percentText(percent)}
        label={t('teacher.stat.done')}
        // A dash says nothing to a screen reader.
        spoken={percent === null ? t('teacher.noLessons') : undefined}
      />
    </StatRow>
  );
}
