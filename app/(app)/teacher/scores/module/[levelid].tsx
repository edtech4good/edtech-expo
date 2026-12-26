import { QuizScoresScreen } from '@/screens';
import { OfflineBannerFrame } from '@/components';

export default function TeacherModuleQuizPage() {
  return (
    <OfflineBannerFrame>
      <QuizScoresScreen kind="module" />
    </OfflineBannerFrame>
  );
}
