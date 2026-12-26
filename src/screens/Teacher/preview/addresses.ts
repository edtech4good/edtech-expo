/**
 * The addresses of the learner's pages as a teacher opens them, and the map
 * those pages go by there (screens/learnerRoutes).
 */
import type { LearnerRoutes } from '../../learnerRoutes';

const ROOT = '/teacher/preview';

export const lessonPreview = (lessonid: string) => ({
  pathname: ROOT,
  params: { lessonid },
});

export const moduleQuizPreview = (levelid: string, start?: string) => ({
  pathname: `${ROOT}/quiz`,
  params: { kind: 'level', levelid, ...(start ? { start } : {}) },
});

export const questionPreview = (params: {
  lessonid: string;
  lessonquizid: string;
  name: string;
  start: string;
}) => ({ pathname: `${ROOT}/quiz`, params });

/** `lessonid`: the lesson the pages belong to; none for a module's quiz. */
export function previewRoutes(
  lessonid: string | undefined,
  leave: () => void,
): LearnerRoutes {
  const params: Record<string, string> = lessonid ? { lessonid } : {};
  const page = (name: string) => ({ pathname: `${ROOT}${name}`, params });
  return {
    home: '/teacher/scores',
    lessons: page(''),
    levels: '/teacher/scores',
    result: `${ROOT}/result`,
    lessonResult: page('/result'),
    learning: page('/learning'),
    practice: page('/practice'),
    quiz: page('/quiz'),
    leave,
    opensAtQuestion: true,
  };
}
