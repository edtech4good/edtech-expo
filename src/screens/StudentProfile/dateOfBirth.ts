/**
 * The Profile screen's "Date of birth" value. The sign-in token carries
 * `dateofbirth` already formatted by the API (en-ZA, e.g. "2012/03/09"), the
 * same shape as `dateofjoin`, which the screen shows as it comes. Show it as
 * it comes too; if a server ever sends an ISO date-time ("2012-03-09T00:00:00.000Z"),
 * keep the date part only, without parsing it into a Date (no timezone shift).
 * Empty or missing gives the same "no answer" text Phone uses.
 */
export function dateOfBirthText(raw: string | null | undefined, noAnswer: string): string {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value) return noAnswer;
  const iso = /^(\d{4}-\d{2}-\d{2})T/.exec(value);
  return iso ? iso[1] : value;
}
