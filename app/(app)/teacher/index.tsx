import { MyClassScreen } from '@/screens';
import { OfflineBannerFrame } from '@/components';
import TeacherPageBoundary from '@/screens/Teacher/TeacherPageBoundary';

export default function TeacherMyClassPage() {
  return (
    <OfflineBannerFrame>
      <TeacherPageBoundary section="class">
        <MyClassScreen />
      </TeacherPageBoundary>
    </OfflineBannerFrame>
  );
}
