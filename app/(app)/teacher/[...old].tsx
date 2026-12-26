import { TEACHER_HOME_ROUTE } from '@/services/session';
import { Redirect } from 'expo-router';

// An old or unknown address below /teacher.
export default function TeacherUnknownPage() {
  return <Redirect href={TEACHER_HOME_ROUTE} />;
}
