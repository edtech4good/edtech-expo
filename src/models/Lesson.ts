import { TemplateTypeById } from '../constants/QuestionTemplate';
import { ContentText } from './Content';

export interface File {
  fileext: string;
  filename: string;
  filetype: number;
}

/** A document an item references besides its primary one (design note "Learning items" §5). Unused for video. */
export interface LessonLearningDocument {
  documentid: string;
  role?: string;
  order?: number;
  documentname?: string;
  documenttypeid?: number;
  [key: string]: unknown;
}

export interface LessonLearning extends ContentText {
  lessonlearningid: string;
  lessonlearningname: string;
  lessonlearningorder: number;
  /**
   * The item's type ('video', and later 'document', 'audio', 'gallery', ...).
   * Missing means 'video': an older server, or a lesson cached by an older
   * build, sends none. Read it through resolveLearningItemType().
   */
  lessonlearningtype?: string;
  /** The type's own body, versioned by its `v`. Null for video. Typed, not read yet. */
  lessonlearningbody?: Record<string, unknown> | null;
  /** Extra documents the item references. Unused for video. */
  documents?: LessonLearningDocument[];
}

export interface StudentLearningProgress {
  content_length: number;
  lastupdated: string;
  lessonlearningid: string;
  points: number;
  progress: number;
  progress_percentage: number;
  studentid: string;
  studentlearningprogressid: string;
  userid: number;
  viewed: number;
}

export interface LessonLearningResource extends LessonLearning {
  documentid: string;
  lessonid: string;
  lessonlearningdescription: string;
  lessonlearningofileobject: File;
  lessonlearningstatus: boolean;
  points: number;
  studentlearningprogress: StudentLearningProgress;
}

export interface QuestionDistractor extends ContentText {
  questiondistractorid: string;
  questiondistractortext: string;
}

export interface QuestionAssociate extends ContentText {
  questionassociatefile: File;
  questionassociatetext: string;
  questionoptionid: string;
}
export interface QuestionOption extends ContentText {
  questionassociate: QuestionAssociate;
  questionoptiondenominatorisstatic: boolean;
  questionoptiondenominatorvalue: string;
  questionoptionfile: File;
  questionoptionid: string;
  questionoptioniscorrect: boolean;
  questionoptionisfraction: boolean;
  questionoptionisstaticfile: boolean;
  questionoptionistext: boolean;
  questionoptionnumeratorisstatic: boolean;
  questionoptionnumeratorvalue: string;
  questionoptionsequence: number;
  questionoptiontext: string;
  questionoptionvalue: string;
}

export interface QuestionHeading extends ContentText {
  headingfile: File;
  headingtext: string;
}

export interface QuestionFeedback extends ContentText {
  correctmessage: string | null;
  incorrectmessage: string | null;
}

export interface Question extends ContentText {
  isdeleted: boolean;
  lastupdated: string;
  questiondistractors: QuestionDistractor[];
  questionfile: File;
  questionheading: QuestionHeading;
  questionnid: string;
  questionidentifier: string;
  questionobject: {
    questiondistractors: QuestionDistractor[];
    questionfile: File;
    questionheading: QuestionHeading;
    questionoptions: QuestionOption[];
    questiontext: string;
    questioncorrectvalue: string;
    questionfeedback?: QuestionFeedback | null;
  };
  questionoptions: QuestionOption[];
  questionstatus: boolean;
  questiontags: string[];
  questiontext: string;
  questioncorrectvalue: string;
  questionfeedback?: QuestionFeedback | null;
  templatetypeid: keyof typeof TemplateTypeById;
}

export interface LessonPractice extends ContentText {
  lessonpracticeid: string;
  lessonpracticename: string;
  lessonpracticeorder: number;
}

export interface LessonPracticeResource {
  lessonpracticeid: string;
  lessonpracticequestionid: string;
  lessonpracticequestionorder: number;
  lessonpracticequestionstatus: boolean;
  question: Question;
  questionid: string;
}

export interface LessonQuizResource {
  lessonquizid: string;
  lessonquizquestionid: string;
  lessonquizquestionorder: number;
  lessonquizquestionstatus: boolean;
  question: Question;
  questionid: string;
}

/** One switched-on question of a module (level) quiz. */
export interface LevelQuizResource {
  levelid: string;
  levelquizquestionid: string;
  levelquizquestionorder: number;
  levelquizquestionstatus: boolean;
  question: Question;
  questionid: string;
}

export interface LessonQuiz extends ContentText {
  lessonquizid: string;
  lessonquizname: string;
  lessonquizorder: number;
}

export type ActivityStatus = 'done' | 'inProgress' | 'todo';

export interface LearningActivityProgress {
  lessonlearningid: string;
  status: ActivityStatus;
  progress_percentage: number;
}

export interface PracticeActivityProgress {
  lessonpracticeid: string;
  status: ActivityStatus;
  attempts: number;
  best_percentage: number | null;
  /** Number of questions in the practice. Added alongside in-lesson status; optional because older/cached responses may not include it. */
  question_count?: number;
}

export interface QuizActivityProgress {
  lessonquizid: string;
  status: ActivityStatus;
  attempts: number;
  best_percentage: number | null;
  /** Number of questions in the quiz. Added alongside in-lesson status; optional because older/cached responses may not include it. */
  question_count?: number;
}

export interface LessonActivityProgress {
  lessonid: string;
  pass_percentage: number;
  learnings: LearningActivityProgress[];
  practices: PracticeActivityProgress[];
  quizzes: QuizActivityProgress[];
}

// GET lesson/level/:levelid/steps — the multi-lesson sibling of
// lesson/:lessonid/activities/progress (LessonActivityProgress above): same
// per-item shape (learnings/practices/quizzes), but one entry per lesson in
// the level, plus lessonorder so structure can be cached without a second
// lookup. Used to build real per-step dots on Level Detail instead of the
// `approximateSteps` guess.
export interface LevelStepsLesson {
  lessonid: string;
  lessonorder: number;
  learnings: LearningActivityProgress[];
  practices: PracticeActivityProgress[];
  quizzes: QuizActivityProgress[];
}

/**
 * The module (level) quiz's status for the learner, built like a lesson
 * quiz's. `null` in LevelSteps.levelquiz means the module has no quiz.
 */
export interface LevelQuizActivityProgress {
  status: ActivityStatus;
  attempts: number;
  best_percentage: number | null;
  question_count: number;
}

export interface LevelSteps {
  levelid: string;
  pass_percentage: number;
  /** Absent from an older server's answer; null when the module has no quiz. */
  levelquiz?: LevelQuizActivityProgress | null;
  lessons: LevelStepsLesson[];
}

export interface Lesson extends ContentText {
  brick_points: number;
  // Server-computed completion, based on the lesson's pass mark (e.g. 80/100
  // points), not on `progress` reaching 100. Optional because cached/older
  // API responses may not include it.
  completed?: boolean;
  isdeleted: boolean;
  learning_points: number;
  lessondescription: string;
  lessonheading: string;
  lessonid: string;
  lessonlearnings: LessonLearning[];
  lessonname: string;
  lessonorder: number;
  lessonpasspercentage: number;
  lessonpractices: LessonPractice[];
  lessonquizzes: LessonQuiz[];
  lessonstatus: boolean;
  levelid: string;
  passing_points: number;
  practicecount: number;
  practices_points: number;
  progress: number;
  quizcount: number;
  quizzes_points: number;
  total_points: number;
}
