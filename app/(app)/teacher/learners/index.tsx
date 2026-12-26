import { LearnersScreen } from '@/screens';
import { OfflineBannerFrame } from '@/components';
import TeacherPageBoundary from '@/screens/Teacher/TeacherPageBoundary';

export default function TeacherLearnersPage() {
  return (
    <OfflineBannerFrame>
      <TeacherPageBoundary section="learners">
        <LearnersScreen />
      </TeacherPageBoundary>
    </OfflineBannerFrame>
  );
}
