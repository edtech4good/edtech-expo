// The sentences of the teacher's pages that depend on a date or a count.
// `now` is TeacherAnswer.now; days are calendar days in the device's time zone.
import { formatDay, formatDayMonth, formatTime } from '@/i18n/formatDate';
import type { TeacherReason } from '@/models';
import { resultPercent } from './results';

export type Translate = (key: string, options?: Record<string, unknown>) => string;

const DAY_MS = 86_400_000;
const dayNumber = (date: Date) =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS;

/**
 * How many calendar days before `now` a moment was: 0 today, and for a moment
 * in the future too. null for no moment, or one that cannot be read.
 */
export function daysSince(iso: string | null, now: Date): number | null {
  const then = iso ? new Date(iso) : null;
  if (!then || Number.isNaN(then.getTime())) return null;
  return Math.max(0, dayNumber(now) - dayNumber(then));
}

/**
 * "21 Dec" in the year of `now`, else "21 Dec 2025": the date on the teacher's
 * pages, in the device's time zone. '' for a moment that cannot be read.
 */
export function dayText(iso: string, now: Date, language: string): string {
  const date = new Date(iso);
  return date.getFullYear() === now.getFullYear()
    ? formatDayMonth(date, language)
    : formatDay(date, language);
}

/** "today", "yesterday", "9 days ago" up to 30, then the date, or "never". */
export function lastActiveWord(
  lastactive: string | null,
  now: Date,
  t: Translate,
  language: string,
): string {
  const days = daysSince(lastactive, now);
  if (days === null) return t('teacher.when.never');
  if (days === 0) return t('teacher.when.today');
  if (days === 1) return t('teacher.when.yesterday');
  if (days <= 30) return t('teacher.when.daysAgo', { count: days });
  return dayText(lastactive as string, now, language);
}

/** "last active 9 days ago"; "never active" ("never" does not fit the sentence). */
export function lastActiveSentence(
  lastactive: string | null,
  now: Date,
  t: Translate,
  language: string,
): string {
  if (daysSince(lastactive, now) === null) return t('teacher.neverActive');
  return t('teacher.lastActive', { when: lastActiveWord(lastactive, now, t, language) });
}

/**
 * Why a learner needs a look. "Nothing for n days" counts from `lastactive`
 * as "n days ago" does, so that the two never differ on one page.
 */
export function reasonText(
  reason: TeacherReason,
  lastactive: string | null,
  now: Date,
  t: Translate,
): string {
  if (reason.reason === 'not_started') return t('teacher.reason.notStarted');
  if (reason.reason === 'inactive') {
    return t('teacher.reason.inactive', { count: daysSince(lastactive, now) ?? reason.days });
  }
  const best = resultPercent(reason.best, false);
  return reason.lesson
    ? t('teacher.reason.stuckLesson', { n: reason.lesson.lessonorder, count: reason.tries, best })
    : t('teacher.reason.stuckModule', { count: reason.tries, best });
}

/** "20 Dec, 10:42", with the year when it is not the year of `now`. */
export const dateTimeText = (date: Date, now: Date, language: string): string =>
  `${dayText(date.toISOString(), now, language)}, ${formatTime(date)}`;

/** The line at the end of a page: how old the server's answer is. */
export function asOfText(asof: string, now: Date, t: Translate, language: string): string {
  const date = new Date(asof);
  if (Number.isNaN(date.getTime())) return '';
  return dayNumber(date) === dayNumber(now)
    ? t('teacher.asOfToday', { time: formatTime(date) })
    : t('teacher.asOf', { date: dateTimeText(date, now, language) });
}

/**
 * The note over a kept answer that could not be asked for again: how old it is,
 * by the server's time (`asof`), as the line at the end of the page says.
 */
export function savedText(asof: string, now: Date, t: Translate, language: string): string {
  const date = new Date(asof);
  if (Number.isNaN(date.getTime())) return '';
  return t('teacher.saved', { date: dateTimeText(date, now, language) });
}
