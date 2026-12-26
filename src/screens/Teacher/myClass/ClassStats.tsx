import { useTranslation } from 'react-i18next';

import type { TeacherOverviewAnswer } from '@/models';

import { lessonShare, percentText } from '../logic/results';
import { StatCard, StatRow } from '../parts';

/** How the class is doing, in three numbers. */
export default function ClassStats({
  totals,
  days,
}: {
  totals: TeacherOverviewAnswer['totals'];
  days: number;
}) {
  const { t } = useTranslation();
  const { percent } = lessonShare(totals.lessonsCompleted, totals.lessonsTotal);
  return (
    <StatRow testID="teacher-class-stats">
      <StatCard
        testID="teacher-stat-learners"
        value={String(totals.learners)}
        label={t('teacher.stat.learners', { count: totals.learners })}
      />
      <StatCard
        testID="teacher-stat-active"
        value={String(totals.active)}
        label={t('teacher.stat.active', { days })}
      />
      <StatCard
        testID="teacher-stat-done"
        value={percentText(percent)}
        label={t('teacher.stat.done')}
        // A dash says nothing to a screen reader.
        spoken={percent === null ? t('teacher.noLessons') : undefined}
      />
    </StatRow>
  );
}
