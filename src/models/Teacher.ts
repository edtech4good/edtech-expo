// What the student API answers on the teacher routes (GET teacher/classes…).
// The field names are the server's. Times are ISO strings and stay strings.
// Each answer arrives inside the usual envelope (TeacherResponse).

/** A moment as `Date.toISOString()` writes it. */
export type TeacherIso = string;

export interface TeacherResponse<T> {
  data: T;
  error?: boolean;
  errormessage?: string;
  contentlanguage?: string | null;
}

/**
 * A row with content names: `translations` when the server has them, and
 * `contentlanguage` (the language of the base text), which the app writes on
 * arrival. Resolve a name with `textOf` (i18n/contentText).
 */
export interface TeacherTranslated {
  translations?: Record<string, Record<string, string>>;
  contentlanguage?: string | null;
}

export interface TeacherLevelName extends TeacherTranslated {
  levelid: string;
  levelname: string;
  levelorder: number;
}

export interface TeacherGradeName extends TeacherTranslated {
  gradeid: string;
  gradename: string;
}

export interface TeacherCurriculumName extends TeacherTranslated {
  curriculumid: string;
  curriculumname: string;
}

export interface TeacherLessonName extends TeacherTranslated {
  lessonid: string;
  lessonname: string;
  lessonorder: number;
}

export interface TeacherClassName {
  standardid: string;
  standardname: string;
}

export interface TeacherPerson {
  studentid: string;
  /** "" when the learner has no first name. */
  firstname: string;
  username: string;
}

/** Why a learner needs a look. A learner's reasons come in this order. */
export type TeacherReason =
  | {
      reason: 'stuck';
      level: TeacherLevelName;
      /** null: the module's own quiz. */
      lesson: TeacherLessonName | null;
      tries: number;
      best: number;
    }
  | { reason: 'inactive'; days: number }
  | { reason: 'not_started' };

// GET teacher/classes

export type TeacherClass = TeacherClassName & { learners: number };

export interface TeacherClassesAnswer {
  asof: TeacherIso;
  classes: TeacherClass[];
}

// GET teacher/classes/:standardid/overview

export type TeacherOverviewLearner = TeacherPerson & {
  lastactive: TeacherIso | null;
  lessonsCompleted: number;
  lessonsTotal: number;
  reasons: TeacherReason[];
};

export type TeacherOverviewModule = TeacherLevelName & {
  grade: TeacherGradeName;
  curriculum: TeacherCurriculumName;
  /** How many of the class take the module. */
  learners: number;
  /** How many of them are at it now. */
  current: number;
};

export type TeacherAwardLevel = TeacherTranslated & {
  levelid: string;
  levelname: string | null;
  levelorder: number | null;
};

export interface TeacherNewAward {
  studentid: string;
  earnedat: TeacherIso;
  level: TeacherAwardLevel;
}

export type TeacherCertificateScope = 'level' | 'grade' | 'curriculum';

export interface TeacherNewCertificate extends TeacherTranslated {
  studentid: string;
  issuedat: TeacherIso;
  scope: TeacherCertificateScope;
  scopeid: string;
  name: string;
}

export interface TeacherOverviewAnswer {
  asof: TeacherIso;
  recent: {
    days: number;
    since: TeacherIso;
    lessonsCompleted: number;
    quizzesPassed: number;
    awards: number;
    certificates: number;
  };
  class: TeacherClassName;
  totals: {
    learners: number;
    active: number;
    lessonsCompleted: number;
    lessonsTotal: number;
  };
  learners: TeacherOverviewLearner[];
  modules: TeacherOverviewModule[];
  newawards: TeacherNewAward[];
  newcertificates: TeacherNewCertificate[];
}

// GET teacher/learners/:studentid

export type TeacherLearnerModule = TeacherLevelName & {
  grade: TeacherGradeName;
  curriculum: TeacherCurriculumName;
  lessonsCompleted: number;
  lessonsTotal: number;
  completed: boolean;
};

/** A quiz the learner has tried. `lesson` null: the module's own quiz. */
export interface TeacherLearnerQuiz {
  level: TeacherLevelName;
  lesson: TeacherLessonName | null;
  /** The quiz; null: the module's own quiz. An older server sends none. */
  lessonquiz?: (TeacherTranslated & { lessonquizid: string; lessonquizname: string | null }) | null;
  tries: number;
  best: number;
  passed: boolean;
  lasttry: TeacherIso;
}

export interface TeacherLearnerAward {
  earnedat: TeacherIso;
  approximate: boolean;
  level: TeacherAwardLevel;
}

export interface TeacherLearnerCertificate extends TeacherTranslated {
  issuedat: TeacherIso;
  scope: TeacherCertificateScope;
  scopeid: string;
  name: string;
}

export interface TeacherLearnerAnswer {
  asof: TeacherIso;
  learner: TeacherPerson & {
    class: TeacherClassName | null;
    lastactive: TeacherIso | null;
  };
  totals: { lessonsCompleted: number; lessonsTotal: number };
  reasons: TeacherReason[];
  modules: TeacherLearnerModule[];
  /** Newest try first. */
  quizzes: TeacherLearnerQuiz[];
  /** Newest first. */
  awards: TeacherLearnerAward[];
  /** Newest first. */
  certificates: TeacherLearnerCertificate[];
}

/** How a class stands on one quiz. */
export interface TeacherStanding {
  tried: number;
  passed: number;
  average: number | null;
  hard: boolean;
}

/** One learner's result on a quiz. Only learners who tried have one. */
export interface TeacherResult {
  studentid: string;
  tries: number;
  best: number;
  passed: boolean;
  lasttry: TeacherIso;
}

// GET teacher/classes/:standardid/modules/:levelid

export type TeacherModuleQuizStanding = TeacherTranslated &
  TeacherStanding & {
    lessonquizid: string;
    lessonquizname: string;
    results: TeacherResult[];
  };

export type TeacherModuleLesson = TeacherLessonName & {
  /** Empty for a lesson with no quiz. */
  quizzes: TeacherModuleQuizStanding[];
};

export interface TeacherModuleAnswer {
  asof: TeacherIso;
  class: TeacherClassName;
  level: TeacherLevelName & {
    grade: TeacherGradeName;
    curriculum: TeacherCurriculumName;
  };
  /** The learners of the class who take this module. */
  learners: TeacherPerson[];
  lessons: TeacherModuleLesson[];
  /** null when the module has no quiz of its own. */
  levelquiz: (TeacherStanding & { results: TeacherResult[] }) | null;
}

// GET teacher/classes/:standardid/lessons/:lessonid
// GET teacher/classes/:standardid/modules/:levelid/quiz

export interface TeacherQuestion extends TeacherTranslated {
  questionid: string;
  templatetypeid: number;
  questiontext: string;
  questionheading: { headingtext: string };
}

export interface TeacherQuestionStanding {
  /** The question's place in the quiz, from 1. */
  number: number;
  tried: number;
  right: number;
  question: TeacherQuestion;
}

export type TeacherQuizStanding = TeacherTranslated &
  TeacherStanding & {
    /** Both null on the module quiz. */
    lessonquizid: string | null;
    lessonquizname: string | null;
    results: TeacherResult[];
    /** Hardest first. */
    questions: TeacherQuestionStanding[];
  };

export interface TeacherQuizAnswer {
  asof: TeacherIso;
  class: TeacherClassName;
  level: TeacherLevelName;
  /** null on the module quiz. */
  lesson: TeacherLessonName | null;
  learners: TeacherPerson[];
  quizzes: TeacherQuizStanding[];
}
