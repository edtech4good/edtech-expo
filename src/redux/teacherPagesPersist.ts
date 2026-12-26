/**
 * How the teacher's answers (TeacherPagesSlice) reach the device: under a key
 * of their own, apart from the root blob that holds the session and the unsent
 * results. They hold learners' names, so they are kept only for as long as
 * the teacher's session lasts:
 *
 * - whenever the slice empties (sign-out, a session the server ended, another
 *   account, a start with nobody signed in), the key is removed, and an app
 *   that signs no teacher in never writes it;
 * - on the web they stay in the tab's own storage (`tabStorage`), which has
 *   the lifetime of the token there (secureToken.ts): a closed tab ends both,
 *   and no other tab reads or overwrites them.
 *
 * What goes to the device is bounded (`keptEntries`), and what is read back is
 * checked (`restoreKept`): anything that cannot be used costs the kept answers
 * and nothing else. Free of native imports so a test can read it; Store.ts
 * supplies the storage.
 */
import { createTransform } from 'redux-persist';

import { isCompleteTeacherAnswer } from '../services/teacherFlow';
import { teacherKeys, type TeacherEntry } from './slices/TeacherPagesSlice';

export const TEACHER_PAGES_PERSIST_KEY = 'teacherPages';

/**
 * The version of what is kept. Raise it whenever an answer or an entry changes
 * shape: a blob of any other version is left unread.
 */
export const TEACHER_PAGES_VERSION = 1;

/** How many answers go to the device, the list of classes among them. */
export const TEACHER_KEPT_MAX = 20;
/** And how much: the answers' JSON in UTF-8 (Android reads back ~2 MB a key). */
export const TEACHER_KEPT_MAX_BYTES = 600 * 1024;
/** An answer not asked for again in this long is dropped when the app starts. */
export const TEACHER_KEPT_MS = 14 * 24 * 60 * 60 * 1000;

type Entries = Record<string, TeacherEntry>;

/**
 * The entries that go to the device: the list of classes first, then the most
 * recently used until the count or the size is reached. An answer larger than
 * the whole limit is left out, and costs the others nothing.
 */
export function keptEntries(entries: Entries): Entries {
  const rank = (key: string) => (key === teacherKeys.classes ? Infinity : entries[key].used);
  const kept: Entries = {};
  let count = 0;
  let bytes = 0;
  for (const key of Object.keys(entries).sort((a, b) => rank(b) - rank(a))) {
    const { restored, ...entry } = entries[key];
    if (entry.bytes > TEACHER_KEPT_MAX_BYTES) continue;
    count += 1;
    bytes += entry.bytes;
    if (count > TEACHER_KEPT_MAX || bytes > TEACHER_KEPT_MAX_BYTES) break;
    kept[key] = entry;
  }
  return kept;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * What was read from the device, as the state may take it: nothing for another
 * version or an unknown shape; else the answers a page can draw and that were
 * asked for in the last TEACHER_KEPT_MS, marked as restored.
 */
export function restoreKept(stored: unknown, version: number, now: number = Date.now()) {
  if (!isRecord(stored)) return undefined;
  const { _persist, ownerId, entries, tick } = stored as Record<string, any>;
  if (_persist?.version !== version) return undefined;
  if (typeof ownerId !== 'string' || !ownerId || !isRecord(entries) || !Number.isFinite(tick)) {
    return undefined;
  }
  const usable: Entries = {};
  for (const [key, value] of Object.entries(entries)) {
    if (!isRecord(value)) continue;
    const { data, savedAt, used, bytes } = value as unknown as TeacherEntry;
    if (![savedAt, used, bytes].every(Number.isFinite)) continue;
    if (now - savedAt > TEACHER_KEPT_MS || !isCompleteTeacherAnswer(key, data)) continue;
    usable[key] = { data, savedAt, used, bytes, restored: true };
  }
  return { _persist, ownerId, entries: usable, tick: tick as number };
}

interface KeyStorage {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<unknown>;
  removeItem: (key: string) => Promise<unknown>;
}

// The blob is JSON whose values are JSON strings: a quote inside an answer is
// escaped, so only the slice's own empty `entries` can read like this.
const HOLDS_NOTHING = '"entries":"{}"';

/**
 * The storage as this key uses it: a state with no answers is no key at all,
 * and a write that fails does not leave the answers written before it.
 */
const withoutEmptyKey = (storage: KeyStorage): KeyStorage => ({
  getItem: key => storage.getItem(key),
  removeItem: key => storage.removeItem(key),
  setItem: async (key, blob) => {
    if (blob.includes(HOLDS_NOTHING)) return storage.removeItem(key);
    try {
      return await storage.setItem(key, blob);
    } catch (e) {
      await storage.removeItem(key);
      throw e;
    }
  },
});

/** The web tab's own storage. Where the browser allows none, nothing is kept. */
export const tabStorage = (): KeyStorage => ({
  getItem: async key => {
    try {
      return globalThis.sessionStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  },
  setItem: async (key, value) => globalThis.sessionStorage?.setItem(key, value),
  removeItem: async key => globalThis.sessionStorage?.removeItem(key),
});

export const teacherPagesPersistConfig = (storage: unknown) => ({
  key: TEACHER_PAGES_PERSIST_KEY,
  version: TEACHER_PAGES_VERSION,
  storage: withoutEmptyKey(storage as KeyStorage),
  // Not `session`: it counts the sign-outs of one run of the app.
  whitelist: ['ownerId', 'entries', 'tick'],
  transforms: [
    createTransform(
      (entries: Entries) => keptEntries(entries),
      (entries: Entries) => entries,
      { whitelist: ['entries'] },
    ),
  ],
  migrate: async (stored: unknown, version: number) => restoreKept(stored, version) as any,
  // As the other keys: wait however long the read takes instead of starting
  // empty and removing what is there.
  timeout: 0,
});
