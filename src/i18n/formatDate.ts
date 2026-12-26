/**
 * Dates and times for the learner app, built by hand in English and Khmer.
 *
 * Chrome ships no Khmer date data (Intl.DateTimeFormat has no `km` locale), so
 * a Khmer page would show English months inside Khmer sentences. English is
 * built by hand too: newer ICU spells September "Sept", and the design says
 * "Sep". The Khmer month names are the ones a Khmer phone's own date data
 * prints. Times are 24-hour in both languages.
 *
 * Local time, as the app has always shown it. No imports, so it runs in plain
 * `tsx` tests and needs no React, store or react-native.
 */

const EN_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const KM_MONTHS = 'មករា កុម្ភៈ មីនា មេសា ឧសភា មិថុនា កក្កដា សីហា កញ្ញា តុលា វិច្ឆិកា ធ្នូ'.split(' ');

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** "12 Nov" or "12 វិច្ឆិកា", for a date whose year goes without saying. '' for an invalid date. */
export function formatDayMonth(date: Date, language: string): string {
  if (!Number.isFinite(date.getTime())) return '';
  const months = language === 'km' ? KM_MONTHS : EN_MONTHS;
  return `${date.getDate()} ${months[date.getMonth()]}`;
}

/** "12 Nov 2026" (English) or "12 វិច្ឆិកា 2026" (Khmer). '' for an invalid date. */
export function formatDay(date: Date, language: string): string {
  const day = formatDayMonth(date, language);
  return day && `${day} ${date.getFullYear()}`;
}

/** "14:05" (24-hour, two digits). */
export function formatTime(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

/** "12 Nov 2026, 14:05" (24-hour, two digits). '' for an invalid date. */
export function formatDayTime(date: Date, language: string): string {
  const day = formatDay(date, language);
  if (!day) return '';
  return `${day}, ${formatTime(date)}`;
}
