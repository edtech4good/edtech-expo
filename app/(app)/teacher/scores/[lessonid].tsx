import { QuizScoresScreen } from '@/screens';
import { OfflineBannerFrame } from '@/components';

export default function TeacherLessonScoresPage() {
  return (
    <OfflineBannerFrame>
      <QuizScoresScreen kind="lesson" />
    </OfflineBannerFrame>
  );
}
