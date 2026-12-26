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
