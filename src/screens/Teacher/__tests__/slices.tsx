/**
 * What is kept of the teacher's answers and choices: whose it is, how much of
 * it, what sign-out does, and what reaches the disk.
 */
import assert from 'node:assert/strict';
import { check, main } from './support/checks';
import { answers } from './support/answers';
import { disk, persistor, signIn, store, restart, settle } from './support/teacherWorld';

const {
  TeacherPagesActions: Pages,
  getTeacherEntry,
  getTeacherSession,
  teacherKeys,
  TEACHER_ENTRIES_MAX,
} = require('../../../redux/slices/TeacherPagesSlice');
const { TeacherChoiceActions: Choice, getTeacherChoice } = require('../../../redux/slices/TeacherChoiceSlice');
const { persistWhitelist } = require('../../../redux/persistWhitelist');

const state = () => store.getState() as any;
const keys = () => Object.keys(state().teacherPages.entries);
const save = (key: string, ownerId = 'teacher-1', data: unknown = { n: key }) =>
  store.dispatch(Pages.save({ ownerId, key, data, savedAt: 100 }));

main(async () => {
  await check('the keys name the request and its ids', () => {
    assert.equal(teacherKeys.classes, 'classes');
    assert.equal(teacherKeys.overview('s'), 'overview/s');
    assert.equal(teacherKeys.learner('st'), 'learner/st');
    assert.equal(teacherKeys.module('s', 'v'), 'module/s/v');
    assert.equal(teacherKeys.lesson('s', 'l'), 'lesson/s/l');
    assert.equal(teacherKeys.quiz('s', 'v'), 'quiz/s/v');
  });

  await check('an entry is read only by its teacher', () => {
    restart();
    save('classes');
    assert.deepEqual(getTeacherEntry('teacher-1', 'classes')(state()).data, { n: 'classes' });
    assert.equal(getTeacherEntry('teacher-2', 'classes')(state()), undefined);
    assert.equal(getTeacherEntry(undefined, 'classes')(state()), undefined);
    assert.equal(getTeacherEntry('teacher-1', null)(state()), undefined);
  });

  await check("a write for another teacher drops what is there", () => {
    restart();
    save('classes');
    save('overview/a');
    save('overview/b', 'teacher-2');
    assert.deepEqual(keys(), ['overview/b']);
    assert.equal(state().teacherPages.ownerId, 'teacher-2');
  });

  await check('forget drops one key; another teacher cannot forget or touch', () => {
    restart();
    save('overview/a');
    save('overview/b');
    store.dispatch(Pages.forget({ ownerId: 'teacher-2', key: 'overview/a' }));
    store.dispatch(Pages.touch({ ownerId: 'teacher-2', key: 'overview/a' }));
    assert.equal(keys().length, 2);
    store.dispatch(Pages.forget({ ownerId: 'teacher-1', key: 'overview/a' }));
    assert.deepEqual(keys(), ['overview/b']);
  });

  await check(`at most ${TEACHER_ENTRIES_MAX} besides the classes; the longest unused go first`, () => {
    restart();
    assert.equal(TEACHER_ENTRIES_MAX, 20);
    save('classes');
    for (let i = 0; i < 20; i += 1) save(`learner/${i}`);
    assert.equal(keys().length, 21);
    store.dispatch(Pages.touch({ ownerId: 'teacher-1', key: 'learner/0' }));
    save('learner/20');
    save('learner/21');
    assert.equal(keys().length, 21);
    assert.ok(keys().includes('classes'), 'the list of classes stays');
    assert.ok(keys().includes('learner/0'), 'a touched one stays');
    assert.ok(!keys().includes('learner/1') && !keys().includes('learner/2'));
    assert.ok(keys().includes('learner/21'));
  });

  await check('sign-out empties the answers and the choices and starts a new session', () => {
    restart();
    save('classes');
    store.dispatch(Choice.chooseClass('s2'));
    store.dispatch(Choice.chooseLevel('lv2'));
    store.dispatch(Choice.chooseSort('progress'));
    const before = getTeacherSession(state());
    store.dispatch({ type: 'common/clearData' });
    assert.deepEqual(keys(), []);
    assert.equal(state().teacherPages.ownerId, null);
    assert.equal(getTeacherSession(state()), before + 1);
    assert.deepEqual(getTeacherChoice(state()), { classId: null, levelId: null, sort: 'name' });
  });

  await check('the choices are persisted, the answers are not', async () => {
    restart();
    assert.ok(persistWhitelist.includes('teacherChoice'));
    assert.ok(!persistWhitelist.includes('teacherPages'));
    await settle();
    signIn('teacher-1');
    const overview = answers.overview();
    save('overview/s1', 'teacher-1', overview);
    save('learner/st1', 'teacher-1', answers.learner());
    store.dispatch(Choice.chooseClass('s2'));
    await persistor.flush();
    await settle();
    const written = [...disk.values()].join('\n');
    assert.ok(written.includes('s2'), 'the chosen class is written');
    assert.ok(!written.includes(overview.learners[0].firstname), 'no learner name is written');
    assert.ok(!written.includes(overview.learners[0].username), 'no username is written');
    assert.ok(!written.includes('teacherPages'));
    assert.ok([...disk.keys()].every(k => !/teacher/i.test(k)), 'no storage key of its own');
  });
});
