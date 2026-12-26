import { router } from 'expo-router';

export function openLearner(studentid: string) {
  router.navigate({
    pathname: '/teacher/learners/[studentid]',
    params: { studentid },
  });
}
