import PreviewStack from '@/screens/Teacher/preview/PreviewStack';
import { useForgetChosen } from '@/screens/Teacher/preview/useForgetChosen';
import TeacherPageBoundary from '@/screens/Teacher/TeacherPageBoundary';

// The boundary is here and not around each page: its Back is the teacher's
// navigator's, past the preview's own stack.
export default function TeacherPreviewLayout() {
  useForgetChosen();
  return (
    <TeacherPageBoundary parent="/teacher/scores" wholePage>
      <PreviewStack />
    </TeacherPageBoundary>
  );
}
