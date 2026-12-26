import { StudentProfileScreen } from '@/screens';
import { OfflineBannerFrame } from '@/components';

export default function TeacherProfilePage() {
  return (
    <OfflineBannerFrame>
      <StudentProfileScreen />
    </OfflineBannerFrame>
  );
}
