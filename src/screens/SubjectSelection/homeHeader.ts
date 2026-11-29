/**
 * Pure rules for the corporate Home header (A-14, D-13), kept free of React so
 * a plain `tsx` script can test them (__tests__/homeHeader.ts).
 */

/** The greeting's translation key, picked from the device's local clock. */
export type GreetingKey =
  | 'screen.subject.greeting'
  | 'screen.subject.greetingAfternoon'
  | 'screen.subject.greetingEvening';

/**
 * Before 12:00 "Good morning", 12:00 to 17:59 "Good afternoon", 18:00 or later
 * "Good evening". `hour` is the local hour, 0 to 23.
 */
export function greetingKeyForHour(hour: number): GreetingKey {
  if (hour < 12) return 'screen.subject.greeting';
  if (hour < 18) return 'screen.subject.greetingAfternoon';
  return 'screen.subject.greetingEvening';
}

/** The greeting for a moment in the device's local time zone. */
export function greetingKeyAt(now: Date): GreetingKey {
  return greetingKeyForHour(now.getHours());
}

/**
 * The avatar's letters: the first character of the first and last name, the
 * way Profile draws them. Code-point safe (Array.from), so a surrogate-pair
 * character is not split into half a character.
 */
export function initialsOf(firstName?: string | null, lastName?: string | null): string {
  const first = firstName ? Array.from(firstName)[0] : '';
  const last = lastName ? Array.from(lastName)[0] : '';
  return `${first}${last}`;
}

/**
 * Parts of the v2 Home header that have no data behind them yet. Each is off
 * until its data exists; while off, nothing is drawn for it (not an empty box).
 * Turning one on shows its slot component (HomeHeaderSlots.tsx), which is built
 * at the same time as the data.
 */
/** The bell. Waits for notifications (D-15, deferred: a business case needs more advanced notification work). */
export const HOME_SHOW_BELL = false;
/** The category chips. Wait for category data: curricula carry no category today. */
export const HOME_SHOW_CATEGORY_CHIPS = false;
/** The "Continue learning" row. Waits for resume data: no endpoint says where the learner left off. */
export const HOME_SHOW_CONTINUE_LEARNING = false;
