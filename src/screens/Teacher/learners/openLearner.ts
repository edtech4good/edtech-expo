import { router } from 'expo-router';

export function openLearner(studentid: string) {
  // The navigator keeps the parameter, outside the page's boundary: a text only.
  if (typeof studentid !== 'string' || !studentid) return;
  router.navigate({
    pathname: '/teacher/learners/[studentid]',
    params: { studentid },
  });
}
