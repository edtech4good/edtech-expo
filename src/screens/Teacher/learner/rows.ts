// What the page of one learner says, as data: no React, so plain scripts can
// test it.
import { textOf, type TranslatableRow } from '@/i18n/contentText';
import type { TeacherLearnerAnswer, TeacherLearnerModule, TeacherReason } from '@/models';
import { earnedDateWording, formatAwardDay } from '@/screens/MyProgress/awards/awardsLogic';

import { groupModules, placeInGrade } from '../logic/modules';
import { scriptLanguage, shownName } from '../logic/people';
import { lessonShare, lessonsText, percentText, resultPercent, resultState, type ResultState } from '../logic/results';
import { dayText, lastActiveSentence, reasonText, type Translate } from '../logic/words';

/** A text with the language to set it in (undefined: the interface's). */
export interface Named {
  text: string;
  language?: string;
}

/** A content name in the interface's language where translated. */
export function contentName(row: object, field: string, language: string): Named {
  const { text, language: textLanguage } = textOf(row as TranslatableRow, field, undefined, language);
  return { text, language: scriptLanguage(text) ?? textLanguage };
}

/** Texts of several names on one line, in Khmer type when any of them is Khmer. */
const joined = (parts: string[]): Named => {
  const text = parts.filter(Boolean).join(' · ');
  return { text, language: scriptLanguage(text) };
};

export interface SummaryLines {
  /** "bopha.k · Class 1A"; only the username without a class. */
  who: Named;
  /** "6 of 12 lessons · last active today". */
  lessons: string;
  percent: string;
  /** The bar's fraction. */
  progress: number;
  reasons: Array<{ kind: TeacherReason['reason']; text: string }>;
}

export function summaryLines(
  data: TeacherLearnerAnswer,
  now: Date,
  t: Translate,
  language: string,
): SummaryLines {
  const { learner, totals, reasons } = data;
  const { percent, progress } = lessonShare(totals.lessonsCompleted, totals.lessonsTotal);
  return {
    who: joined([learner.username, learner.class?.standardname ?? '']),
    lessons: [
      totals.lessonsTotal > 0
        ? lessonsText(totals.lessonsCompleted, totals.lessonsTotal, t)
        : t('teacher.noLessons'),
      lastActiveSentence(learner.lastactive, now, t, language),
    ].join(' · '),
    percent: percentText(percent),
    progress,
    reasons: reasons.map(reason => ({
      kind: reason.reason,
      text: reasonText(reason, learner.lastactive, now, t),
    })),
  };
}

export interface ModuleRow {
  levelid: string;
  name: Named;
  meta: string;
  done: boolean;
  /** Its place among the modules of its grade, from 1. */
  place: number;
}

export interface ModuleRowGroup {
  key: string;
  /** "Curriculum · Grade"; only when there is more than one group. */
  heading?: Named;
  rows: ModuleRow[];
}

export function moduleGroups(
  modules: readonly TeacherLearnerModule[],
  quizzes: TeacherLearnerAnswer['quizzes'],
  t: Translate,
  language: string,
): ModuleRowGroup[] {
  const { groups, headings } = groupModules(modules);
  const tried = new Set(quizzes.map(quiz => quiz.level.levelid));
  return groups.map(group => ({
    key: group.key,
    heading: headings
      ? joined([
          contentName(group.curriculum, 'curriculumname', language).text,
          contentName(group.grade, 'gradename', language).text,
        ])
      : undefined,
    rows: group.modules.map(module => ({
      levelid: module.levelid,
      name: contentName(module, 'levelname', language),
      meta:
        !module.completed && module.lessonsCompleted === 0 && !tried.has(module.levelid)
          ? t('screen.lesson.status.todo')
          : lessonsText(module.lessonsCompleted, module.lessonsTotal, t),
      done: module.completed,
      place: placeInGrade(modules, module.levelid),
    })),
  }));
}

export interface QuizRow {
  key: string;
  title: Named;
  detail: Named;
  percent: string;
  state: ResultState;
}

export function quizRows(
  data: Pick<TeacherLearnerAnswer, 'quizzes' | 'modules'>,
  now: Date,
  t: Translate,
  language: string,
): QuizRow[] {
  // With modules of more than one grade or curriculum, say which.
  const { headings } = groupModules(data.modules);
  const perLesson = new Map<string, number>();
  for (const { lesson } of data.quizzes) {
    if (lesson) perLesson.set(lesson.lessonid, (perLesson.get(lesson.lessonid) ?? 0) + 1);
  }
  return data.quizzes.map((quiz, index) => {
    const moduleName = contentName(quiz.level, 'levelname', language);
    const title = quiz.lesson
      ? contentName(quiz.lesson, 'lessonname', language)
      : { text: t('screen.level.moduleQuiz.chip') };
    // Two quizzes of one lesson would read the same: each says its own name.
    const quizName =
      quiz.lessonquiz && quiz.lesson && perLesson.get(quiz.lesson.lessonid)! > 1
        ? contentName(quiz.lessonquiz, 'lessonquizname', language).text
        : '';
    return {
      // An older server does not say which quiz of a lesson a row is.
      key:
        quiz.lessonquiz?.lessonquizid ??
        `${quiz.level.levelid}/${quiz.lesson?.lessonid ?? 'module'}/${index}`,
      title,
      detail: joined([
        quizName,
        quiz.lesson ? t('screen.level.lessonChip', { n: quiz.lesson.lessonorder }) : '',
        !quiz.lesson || headings ? moduleName.text : '',
        t('teacher.tries', { count: quiz.tries }),
        dayText(quiz.lasttry, now, language),
      ]),
      percent: percentText(resultPercent(quiz.best, quiz.passed)),
      state: resultState(quiz),
    };
  });
}

export interface EarnedRow {
  key: string;
  name: Named;
  detail: string;
}

export function awardRows(
  awards: TeacherLearnerAnswer['awards'],
  t: Translate,
  language: string,
): EarnedRow[] {
  return awards.map(award => {
    const name = contentName(award.level, 'levelname', language);
    const { key, date } = earnedDateWording(award.earnedat, award.approximate, language);
    return {
      key: award.level.levelid,
      name: name.text ? name : { text: t('awards.module') },
      detail: t(`awards.${key}`, { date }),
    };
  });
}

const SCOPE = {
  level: { field: 'levelname', word: 'certificates.scopeModule' },
  grade: { field: 'gradename', word: 'certificates.scopeGrade' },
  curriculum: { field: 'curriculumname', word: 'certificates.scopeProgramme' },
} as const;

export function certificateRows(
  certificates: TeacherLearnerAnswer['certificates'],
  t: Translate,
  language: string,
): EarnedRow[] {
  return certificates.flatMap(certificate => {
    // A newer server can send a certificate for something this app has no word for.
    if (!Object.prototype.hasOwnProperty.call(SCOPE, certificate.scope)) return [];
    const { field, word } = SCOPE[certificate.scope];
    // The answer's name is `name`; its translations are under the content's column.
    const name = contentName({ ...certificate, [field]: certificate.name }, field, language);
    const date = formatAwardDay(certificate.issuedat, language);
    return {
      key: `${certificate.scope}/${certificate.scopeid}`,
      name: name.text ? name : { text: t(word) },
      detail: t(date ? 'certificates.issuedLine' : 'certificates.issuedNoDate', {
        scope: t(word),
        date,
      }),
    };
  });
}

/** The header's title for a learner: the first name, else the username. */
export const headerName = (person: { firstname: string; username: string }): string =>
  shownName(person).name;
