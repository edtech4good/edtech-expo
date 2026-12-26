// Which learners need a look, the four ways to sort the list, and the search.
// The list arrives in the server's name order; equal learners keep it (every
// sort here is stable).
import type { TeacherOverviewLearner, TeacherReason } from '@/models';
import type { TeacherSort } from '@/redux/slices/TeacherChoiceSlice';

type Learner = Pick<
  TeacherOverviewLearner,
  'firstname' | 'username' | 'lastactive' | 'lessonsCompleted' | 'lessonsTotal' | 'reasons'
>;

/** When the learner was last active; never is longest ago of all. */
const activeAt = (l: Pick<Learner, 'lastactive'>) =>
  l.lastactive ? Date.parse(l.lastactive) || 0 : -Infinity;

const RANK: Record<TeacherReason['reason'], number> = {
  stuck: 0,
  inactive: 1,
  not_started: 2,
};

const compareNumbers = (a: number, b: number) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * The learners with a reason: those who are stuck (most tries first), then the
 * inactive (longest first), then those who have not started, by name.
 */
export function needsLook<T extends Learner>(learners: readonly T[]): T[] {
  return learners
    .filter(l => l.reasons.length > 0)
    .sort((a, b) => {
      const first = a.reasons[0];
      const second = b.reasons[0];
      const byRank = RANK[first.reason] - RANK[second.reason];
      if (byRank !== 0) return byRank;
      if (first.reason === 'stuck' && second.reason === 'stuck') {
        return second.tries - first.tries;
      }
      if (first.reason === 'inactive') return compareNumbers(activeAt(a), activeAt(b));
      return 0;
    });
}

/** The part of their own lessons a learner has done; without lessons, last. */
const part = (l: Learner) =>
  l.lessonsTotal > 0 ? l.lessonsCompleted / l.lessonsTotal : Infinity;

export function sortLearners<T extends Learner>(
  learners: readonly T[],
  sort: TeacherSort,
): T[] {
  switch (sort) {
    case 'look': {
      const first = needsLook(learners);
      return [...first, ...learners.filter(l => l.reasons.length === 0)];
    }
    case 'progress':
      return [...learners].sort((a, b) => compareNumbers(part(a), part(b)));
    case 'active':
      return [...learners].sort((a, b) => compareNumbers(activeAt(a), activeAt(b)));
    default:
      return [...learners];
  }
}

/** A text as the search compares it. */
export const searchForm = (text: string): string =>
  text
    .normalize('NFC')
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, '')
    .trim()
    .toLowerCase();

/** The learners whose first name or username holds `text`, any part of it. */
export function searchLearners<T extends Pick<Learner, 'firstname' | 'username'>>(
  learners: readonly T[],
  text: string,
): T[] {
  const needle = searchForm(text);
  if (!needle) return [...learners];
  return learners.filter(
    l => searchForm(l.firstname).includes(needle) || searchForm(l.username).includes(needle),
  );
}

/** What the line under the class says after the order was changed. */
const ORDER_NOTES: Record<TeacherSort, string | null> = {
  name: null,
  look: 'teacher.sort.lookFirst',
  progress: 'teacher.sort.fewestFirst',
  active: 'teacher.sort.longestFirst',
};

/**
 * The key of that line; null for the order by name. Sorted by who needs a look
 * while nobody does, the list cannot be "needs a look first": it says so.
 */
export function orderNote(
  sort: TeacherSort,
  learners: readonly Pick<Learner, 'reasons'>[],
): string | null {
  if (sort === 'look' && learners.every(l => l.reasons.length === 0)) {
    return 'teacher.look.none';
  }
  return ORDER_NOTES[sort];
}
