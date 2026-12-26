/** Who needs a look, the four sorts, and the search. */
import assert from 'node:assert/strict';
import { check, main } from './support/checks';
import { inactive, learner, names, notStarted, stuck } from './support/learners';
import { needsLook, searchLearners, sortLearners, orderNote } from '../logic/order';

const ago = (days: number) => new Date(Date.UTC(2026, 11, 26) - days * 86_400_000).toISOString();

// In the server's name order.
const list = [
  learner('Ari', { reasons: [notStarted], lastactive: null, lessonsCompleted: 0 }),
  learner('Bel', { reasons: [inactive(9)], lastactive: ago(9), lessonsCompleted: 3 }),
  learner('Cam', { lastactive: ago(1), lessonsCompleted: 0, lessonsTotal: 0 }),
  learner('Dee', { reasons: [stuck(3)], lastactive: ago(2), lessonsCompleted: 2 }),
  learner('Eli', { reasons: [inactive(20)], lastactive: ago(20), lessonsCompleted: 1 }),
  learner('Fen', { reasons: [stuck(5), inactive(8)], lastactive: ago(8), lessonsCompleted: 2 }),
  learner('Gil', { reasons: [notStarted], lastactive: ago(0), lessonsCompleted: 0 }),
];

main(async () => {
  await check('stuck by most tries, then inactive longest first, then not started by name', () => {
    assert.deepEqual(names(needsLook(list)), ['Fen', 'Dee', 'Eli', 'Bel', 'Ari', 'Gil']);
  });
  await check('equal ones stay in the order they came', () => {
    const same = [
      learner('Zed', { reasons: [stuck(3)] }),
      learner('Amy', { reasons: [stuck(3)] }),
      learner('Kit', { reasons: [inactive(9)], lastactive: ago(9) }),
      learner('Bo', { reasons: [inactive(9)], lastactive: ago(9) }),
    ];
    assert.deepEqual(names(needsLook(same)), ['Zed', 'Amy', 'Kit', 'Bo']);
  });
  await check('nobody to look at', () => {
    assert.deepEqual(needsLook([learner('Ari')]), []);
  });
  await check('sort by name: as the server sent them, in a new array', () => {
    const sorted = sortLearners(list, 'name');
    assert.deepEqual(names(sorted), names(list));
    assert.notEqual(sorted, list);
  });
  await check('sort by needs a look: those first, then everybody else by name', () => {
    assert.deepEqual(names(sortLearners(list, 'look')), ['Fen', 'Dee', 'Eli', 'Bel', 'Ari', 'Gil', 'Cam']);
  });
  await check('sort by progress: smallest part first, without lessons last, equal ones by name', () => {
    assert.deepEqual(names(sortLearners(list, 'progress')), ['Ari', 'Gil', 'Eli', 'Dee', 'Fen', 'Bel', 'Cam']);
    const parts = [
      learner('Half', { lessonsCompleted: 2, lessonsTotal: 4 }),
      learner('Third', { lessonsCompleted: 4, lessonsTotal: 12 }),
    ];
    assert.deepEqual(names(sortLearners(parts, 'progress')), ['Third', 'Half'], 'the part, not the count');
  });
  await check('sort by last active: never first, then longest ago', () => {
    assert.deepEqual(names(sortLearners(list, 'active')), ['Ari', 'Eli', 'Bel', 'Fen', 'Dee', 'Cam', 'Gil']);
    const never = [learner('A', { lastactive: ago(400) }), learner('B', { lastactive: null }), learner('C', { lastactive: null })];
    assert.deepEqual(names(sortLearners(never, 'active')), ['B', 'C', 'A']);
  });
  await check('200 learners: every sort keeps all, and the input is not touched', () => {
    const many = Array.from({ length: 200 }, (_, i) =>
      learner(`L${String(i).padStart(3, '0')}`, {
        lessonsCompleted: i % 13,
        lessonsTotal: 12,
        lastactive: i % 11 === 0 ? null : ago(i % 40),
        reasons: i % 3 === 0 ? [stuck(3 + (i % 4))] : [],
      }),
    );
    const before = names(many);
    for (const sort of ['name', 'look', 'progress', 'active'] as const) {
      const sorted = sortLearners(many, sort);
      assert.equal(new Set(sorted).size, 200, sort);
    }
    assert.deepEqual(names(many), before);
    const tries = needsLook(many).map(l => (l.reasons[0] as { tries: number }).tries);
    assert.deepEqual(tries, [...tries].sort((a, b) => b - a));
    const parts = sortLearners(many, 'progress').map(l => l.lessonsCompleted);
    assert.deepEqual(parts, [...parts].sort((a, b) => a - b));
  });
  await check('search: any part of the first name or the username, capitals ignored', () => {
    const people = [learner('Testa', { username: 'tk.01' }), learner('Mocka', { username: 'mk.02' })];
    assert.deepEqual(names(searchLearners(people, 'EST')), ['Testa']);
    assert.deepEqual(names(searchLearners(people, 'K.0')), ['Testa', 'Mocka']);
    assert.deepEqual(names(searchLearners(people, '  mOcKa ')), ['Mocka']);
    assert.deepEqual(names(searchLearners(people, 'nobody')), []);
    assert.deepEqual(names(searchLearners(people, '')), ['Testa', 'Mocka']);
    assert.deepEqual(names(searchLearners(people, '  \u200B ')), ['Testa', 'Mocka']);
  });
  await check('search: Khmer, decomposed letters and zero-width characters', () => {
    const people = [
      learner('សុខា', { username: 'a' }),
      learner('ដា\u200Bរា', { username: 'b' }),
      learner('Ame\u0301lie', { username: 'c' }),
    ];
    assert.deepEqual(names(searchLearners(people, 'ខា')), ['សុខា']);
    assert.deepEqual(names(searchLearners(people, 'ដារា')), ['ដា\u200Bរា']);
    assert.deepEqual(names(searchLearners(people, '\u200Bសុ\u200C')), ['សុខា']);
    assert.deepEqual(names(searchLearners(people, 'AMÉL')), ['Ame\u0301lie']);
  });
  await check('the line under the class names the order, or that nobody needs a look', () => {
    const some = [{ reasons: [] }, { reasons: [{ reason: 'not_started' as const }] }];
    const none = [{ reasons: [] }, { reasons: [] }];
    assert.equal(orderNote('name', some), null);
    assert.equal(orderNote('look', some), 'teacher.sort.lookFirst');
    assert.equal(orderNote('look', none), 'teacher.look.none');
    assert.equal(orderNote('progress', none), 'teacher.sort.fewestFirst');
    assert.equal(orderNote('active', none), 'teacher.sort.longestFirst');
  });
});
