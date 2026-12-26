import { ScoresScreen } from '@/screens';
import { OfflineBannerFrame } from '@/components';
import TeacherPageBoundary from '@/screens/Teacher/TeacherPageBoundary';

export default function TeacherScoresPage() {
  return (
    <OfflineBannerFrame>
      <TeacherPageBoundary>
        <ScoresScreen />
      </TeacherPageBoundary>
    </OfflineBannerFrame>
  );
}
