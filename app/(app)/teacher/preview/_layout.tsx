import PreviewStack from '@/screens/Teacher/preview/PreviewStack';
import { LessonFailedProvider, useDropFailedLesson } from '@/screens/Teacher/preview/lessonFailure';
import { useForgetChosen } from '@/screens/Teacher/preview/useForgetChosen';
import TeacherPageBoundary from '@/screens/Teacher/TeacherPageBoundary';

// The boundary is here and not around each page: its Back is the teacher's
// navigator's, past the preview's own stack.
export default function TeacherPreviewLayout() {
  useForgetChosen();
  const { failed, beforeRetry } = useDropFailedLesson();
  return (
    <TeacherPageBoundary parent="/teacher/scores" wholePage beforeRetry={beforeRetry}>
      <LessonFailedProvider value={failed}>
        <PreviewStack />
      </LessonFailedProvider>
    </TeacherPageBoundary>
  );
}
