import { QuizScoresScreen } from '@/screens';
import { OfflineBannerFrame } from '@/components';
import TeacherPageBoundary from '@/screens/Teacher/TeacherPageBoundary';

export default function TeacherModuleQuizPage() {
  return (
    <OfflineBannerFrame>
      <TeacherPageBoundary parent="/teacher/scores">
        <QuizScoresScreen kind="module" />
      </TeacherPageBoundary>
    </OfflineBannerFrame>
  );
}
