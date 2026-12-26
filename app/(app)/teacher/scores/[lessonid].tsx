import { QuizScoresScreen } from '@/screens';
import { OfflineBannerFrame } from '@/components';
import TeacherPageBoundary from '@/screens/Teacher/TeacherPageBoundary';

export default function TeacherLessonScoresPage() {
  return (
    <OfflineBannerFrame>
      <TeacherPageBoundary parent="/teacher/scores">
        <QuizScoresScreen kind="lesson" />
      </TeacherPageBoundary>
    </OfflineBannerFrame>
  );
}
