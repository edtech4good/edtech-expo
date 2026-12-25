// What the lesson screen shows about its activities, as pure rules with no
// react-native imports so they run under plain node. Both designs of
// LessonSelectionScreen only render what this returns.
import _ from 'lodash';
import type {
  ActivityStatus,
  Lesson,
  LessonLearning,
  LessonPractice,
  LessonQuiz,
} from '../../models/Lesson';
import { isLearningItemSupported } from '../../constants/LearningItems';
import { pickNextStep } from './nextStep';

export type ActivityType = 'learning' | 'practice' | 'quiz';

export interface LessonPlanInput {
  t: (key: string, options?: Record<string, unknown>) => string;
  statusFor: (id: string) => ActivityStatus;
  questionCountFor: (id: string) => number | undefined;
  unsyncedFor: (id: string) => boolean;
}

interface StepActivity {
  id: string;
  type: ActivityType;
  /** 1-based position within its own type, for "N of M" eyebrows/labels. */
  indexInType: number;
  countInType: number;
  name: string;
  /** The language `name` is in (bilingual content). */
  nameLanguage?: string;
  /** A learning item of a type this build cannot render: shown, never opened, never "next". */
  unsupported: boolean;
  /** The learning, practice or quiz itself, to open. */
  item: LessonLearning | LessonPractice | LessonQuiz;
}

export interface PlannedStep extends StepActivity {
  status: ActivityStatus;
  unsynced: boolean;
  isNext: boolean;
  /** "Start" / "Continue", on the next step only. */
  ctaLabel?: string;
  /** A learning's name; a practice's or quiz's question count once known, else its name. */
  title: string;
  /** "8 questions · scored": practices and quizzes only, left out while unknown. */
  countText?: string;
  eyebrow: string;
  statusText: string;
  /** The label a screen reader is given for this step under the title it shows. */
  spokenAs: (title: string) => string;
  /** The footer button's words when this step is the next one. */
  footerLabel: string;
}

export interface LessonPlan {
  /** Learnings, then practices, then quizzes, each in its own order. */
  steps: PlannedStep[];
  next: PlannedStep | undefined;
  /** "2 videos", "1 practice", "1 quiz": the counts that are not zero. */
  counts: string[];
}

export function lessonPlan(
  lesson: Pick<Lesson, 'lessonlearnings' | 'lessonpractices' | 'lessonquizzes'>,
  { t, statusFor, questionCountFor, unsyncedFor }: LessonPlanInput,
): LessonPlan {
  const sortedLearnings: LessonLearning[] = _.sortBy(
    lesson.lessonlearnings,
    'lessonlearningorder',
  );
  const sortedPractices: LessonPractice[] = _.sortBy(
    lesson.lessonpractices,
    'lessonpracticeorder',
  );
  const quizzes: LessonQuiz[] = _.sortBy(
    lesson.lessonquizzes,
    'lessonquizorder',
  );

  const activities: StepActivity[] = [
    ...sortedLearnings.map((ll, i) => ({
      id: ll.lessonlearningid,
      type: 'learning' as const,
      indexInType: i + 1,
      countInType: sortedLearnings.length,
      name: ll.lessonlearningname,
      nameLanguage: ll.textLanguage?.lessonlearningname,
      unsupported: !isLearningItemSupported(ll),
      item: ll,
    })),
    ...sortedPractices.map((lp, i) => ({
      id: lp.lessonpracticeid,
      type: 'practice' as const,
      indexInType: i + 1,
      countInType: sortedPractices.length,
      name: lp.lessonpracticename,
      nameLanguage: lp.textLanguage?.lessonpracticename,
      unsupported: false,
      item: lp,
    })),
    ...quizzes.map((lq, i) => ({
      id: lq.lessonquizid,
      type: 'quiz' as const,
      indexInType: i + 1,
      countInType: quizzes.length,
      name: lq.lessonquizname,
      nameLanguage: lq.textLanguage?.lessonquizname,
      unsupported: false,
      item: lq,
    })),
  ];

  // "Next step": the first activity, in learnings -> practices -> quizzes
  // order, that isn't done yet. Only that row gets a CTA pill and the
  // border; every other row shows its plain status icon. If everything is
  // done, it is undefined and the footer is hidden.
  // An unsupported learning item is neither done nor openable, so it is
  // skipped here (see nextStep.ts).
  const nextActivity = pickNextStep(
    activities,
    statusFor,
    step => !step.unsupported,
  );

  const stepTypeLabel = (type: ActivityType) =>
    t(`screen.lesson.stepType.${type}`);

  const eyebrowFor = (step: StepActivity) =>
    step.countInType > 1
      ? t('screen.lesson.stepEyebrowWithCount', {
          type: stepTypeLabel(step.type),
          i: step.indexInType,
          n: step.countInType,
        })
      : stepTypeLabel(step.type);

  const countTextFor = (step: StepActivity) => {
    if (step.type === 'learning') return undefined;
    const count = questionCountFor(step.id);
    if (count == null) return undefined;
    return step.type === 'practice'
      ? t('screen.lesson.practiceQuestions', { count })
      : t('screen.lesson.quizQuestions', { count });
  };

  const statusTextFor = (step: StepActivity, unsynced: boolean) => {
    if (step.unsupported) return t('screen.lesson.unsupportedItem');
    const status = statusFor(step.id);
    if (unsynced && status === 'done') return t('screen.lesson.status.unsynced');
    if (status === 'done')
      return step.type === 'learning'
        ? t('screen.lesson.status.learningDone')
        : t('screen.lesson.status.done');
    if (status === 'inProgress') return t('screen.lesson.status.inProgress');
    // todo
    return step.type === 'quiz'
      ? t('screen.lesson.status.quizTodo')
      : t('screen.lesson.status.todo');
  };

  const steps: PlannedStep[] = activities.map(step => {
    const isNext = step.id === nextActivity?.id;
    const status = statusFor(step.id);
    const unsynced = unsyncedFor(step.id);
    const verb = status === 'inProgress' ? t('cta.continue') : t('cta.start');
    const ctaLabel = isNext ? verb : undefined;
    const statusText = statusTextFor(step, unsynced);
    const countText = countTextFor(step);
    // Omit " i of n" when there's only one of this type — same rule as
    // eyebrowFor.
    const spokenAs = (title: string) =>
      t(
        step.countInType > 1
          ? 'screen.lesson.stepA11yLabel'
          : 'screen.lesson.stepA11yLabelSingle',
        {
          type: stepTypeLabel(step.type),
          i: step.indexInType,
          n: step.countInType,
          title,
          status: ctaLabel ?? statusText,
        },
      );
    return {
      ...step,
      status,
      unsynced,
      isNext,
      ctaLabel,
      title: countText ?? step.name,
      countText,
      eyebrow: eyebrowFor(step),
      statusText,
      spokenAs,
      footerLabel: t(
        step.countInType > 1
          ? 'screen.lesson.footerCtaWithIndex'
          : 'screen.lesson.footerCta',
        { verb, type: stepTypeLabel(step.type), i: step.indexInType },
      ),
    };
  });

  // Only items this build plays are videos; an unsupported item is listed
  // with its notice but is not counted as one.
  const videoCount = sortedLearnings.filter(isLearningItemSupported).length;
  const counts = [
    videoCount > 0
      ? t('screen.lesson.metaVideos', { count: videoCount })
      : undefined,
    sortedPractices.length > 0
      ? t('screen.lesson.metaPractices', { count: sortedPractices.length })
      : undefined,
    quizzes.length > 0
      ? t('screen.lesson.metaQuizzes', { count: quizzes.length })
      : undefined,
  ].filter((part): part is string => !!part);

  return { steps, next: steps.find(step => step.isNext), counts };
}
