// How a learner is shown: the name, the initials and the tint of the avatar.
import type { TeacherPerson } from '@/models';

type Named = Pick<TeacherPerson, 'firstname' | 'username'>;

/** The seven tints of the avatars. Dark text reads on all of them. */
export const AVATAR_TINTS = [
  '#E6DDFF',
  '#DCE9FF',
  '#E1F7EC',
  '#FFE9D6',
  '#E3EAF3',
  '#D9F3F5',
  '#EDE4FF',
] as const;

/**
 * The name to show (the first name, else the username), and the username to
 * show beside it: null when it is already the name.
 */
export function shownName({ firstname, username }: Named): {
  name: string;
  username: string | null;
} {
  const name = firstname.trim() || username;
  return { name, username: name === username ? null : username };
}

/** What a list of learners calls one of them. */
export interface ListName {
  name: string;
  /** Beside the name, only when the name alone does not tell who it is. */
  username: string | null;
}

/** Two first names are the same whatever their end spaces, capitals and Unicode form. */
const sameName = (firstname: string) => firstname.trim().normalize('NFC').toLowerCase();

/**
 * The names of a list of learners, by `studentid`: the first name alone (as
 * shownName gives it), and the username too for those who share theirs with
 * somebody else of the same list. Give it everybody the answer names, not only
 * the rows that are drawn.
 */
export function listNames(
  people: readonly (Named & Pick<TeacherPerson, 'studentid'>)[],
): Map<string, ListName> {
  const holders = new Map<string, Set<string>>();
  for (const { studentid, firstname } of people) {
    const key = sameName(firstname);
    if (!key) continue;
    holders.set(key, (holders.get(key) ?? new Set()).add(studentid));
  }
  return new Map(
    people.map(person => {
      const { name, username } = shownName(person);
      const shared = (holders.get(sameName(person.firstname))?.size ?? 0) > 1;
      return [person.studentid, { name, username: shared ? username : null }];
    }),
  );
}

// No \p{…} classes: the letter ranges are written out, so that every
// JavaScript engine the app runs on reads them alike.
const LATIN_LETTER = /[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F\u1E00-\u1EFF]/;
/** What a name may start with that is no initial. */
const LEADING = /^[\s\d!-/:-@[-`{-~\u200B-\u200D\u2060\uFEFF]+/;

/**
 * A Latin name: its first two letters in capitals. Any other script: its first
 * letter only, without vowel signs. No first name: from the username.
 */
export function initials({ firstname, username }: Named): string {
  const whole = (firstname.trim() || username.trim()).normalize('NFC');
  const chars = Array.from(whole.replace(LEADING, ''));
  // Digits and signs only: its first two characters.
  if (chars.length === 0) return Array.from(whole).slice(0, 2).join('');
  if (!LATIN_LETTER.test(chars[0])) return chars[0];
  return chars
    .filter(c => LATIN_LETTER.test(c))
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

/** The same tint for the same learner on every page (FNV-1a of the id). */
export function avatarTint(studentid: string): string {
  let hash = 0x811c9dc5;
  for (const char of studentid.toLowerCase()) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193) >>> 0;
  }
  return AVATAR_TINTS[hash % AVATAR_TINTS.length];
}

/**
 * The language to set a name in: a name in Khmer script takes the Khmer font
 * and line height whatever the interface speaks; any other follows the
 * interface.
 */
export const scriptLanguage = (text: string): 'km' | undefined =>
  /[\u1780-\u17FF]/.test(text) ? 'km' : undefined;
