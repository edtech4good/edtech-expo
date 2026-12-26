import { LearnerScreen } from '@/screens';
import { OfflineBannerFrame } from '@/components';
import TeacherPageBoundary from '@/screens/Teacher/TeacherPageBoundary';

export default function TeacherLearnerPage() {
  return (
    <OfflineBannerFrame>
      <TeacherPageBoundary parent="/teacher/learners">
        <LearnerScreen />
      </TeacherPageBoundary>
    </OfflineBannerFrame>
  );
}
