import { Course } from './Course';
import { RawProgressSummary } from './ProgressSummary';
import {
  Lesson,
  LessonActivityProgress,
  LevelSteps,
  LessonLearningResource,
  LessonPracticeResource,
  LessonQuizResource,
  LevelQuizResource,
} from './Lesson';
import { Level } from './Level';
import { LibraryCurriculum } from './Library';
import { Subject } from './Subject';
import { Unit } from './Unit';

export interface EdtechLoginResponse {
  data: { accessToken: string };
}

export interface BrandingResponse {
  error: boolean;
  data: {
    uitheme: 'kids' | 'corporate';
    brandingconfig: { logourl?: string; displayname?: string } | null;
  };
}

export interface SubjectResponse {
  data: Subject[];
}

export interface CourseResponse {
  data: Course[];
}

export interface UnitResponse {
  data: Unit[];
}

export interface LevelIndexResponse {
  data: Omit<Unit, 'progress'>[];
}

export interface CourseIndexResponse {
  data: Omit<Course, 'progress' | 'number_levels' | 'progress_points'>[];
}

export interface LevelResponse {
  data: Level;
}

export interface LessonResponse {
  data: Lesson;
}

export interface LessonLearningResponse {
  data: LessonLearningResource;
}

export interface LessonPracticeResponse {
  data: LessonPracticeResource[];
}

export interface LessonQuizResponse {
  data: LessonQuizResource[];
}

/** GET question/level/:levelid: the level row, with its quiz rows under levelquizquestions. */
export interface LevelQuizResponse {
  data: { levelid: string; levelquizquestions: LevelQuizResource[] };
}

export interface LessonActivityProgressResponse {
  data: LessonActivityProgress;
  error: boolean;
}

export interface LevelStepsResponse {
  data: LevelSteps;
  error: boolean;
}

// GET level/library — every level the learner has access to, grouped by
// curriculum → grade. See src/models/Library.ts for the nested shapes.
export interface LibraryResponse {
  data: {
    generated_at: string;
    curricula: LibraryCurriculum[];
  };
  error: boolean;
}

export interface ProgressSummaryResponse {
  data: RawProgressSummary;
  error: boolean;
}
