/**
 * When the list of classes arrives, what is kept about a class that is not in
 * it goes; a page that is looked at and loses its answer this way asks again.
 * The real hooks over the app's reducers.
 */
import assert from 'node:assert/strict';
import { check, main } from './support/checks';
import { answers } from './support/answers';
import {
  act,
  disk,
  mount,
  ok,
  release,
  restart,
  serve,
  server,
  settle,
  store,
  written,
} from './support/teacherWorld';

const { TeacherPagesActions: Pages } = require('../../../redux/slices/TeacherPagesSlice');
const { TeacherChoiceActions } = require('../../../redux/slices/TeacherChoiceSlice');
const hooks =
  require('../../../services/hooks/useTeacher') as typeof import('../../../services/hooks/useTeacher');

const state = () => store.getState() as any;
const keptKeys = () => Object.keys(state().teacherPages.entries).sort();
const count = (path: string) => server.requests.filter(r => r === path).length;

const LEARNER = 'teacher/learners/st1';
const classes = (...ids: string[]) =>
  answers.classes(ids.map(id => [id, `Class ${id}`, 1] as [string, string, number]));
const learner = (standardid: string | null, firstname = 'Testa') => {
  const answer = answers.learner();
  answer.learner = {
    ...answer.learner,
    firstname,
    class: standardid ? { standardid, standardname: `Class ${standardid}` } : null,
  };
  return answer;
};

const keep = (key: string, data: unknown) =>
  act(() => {
    store.dispatch(
      Pages.save({ ownerId: 'teacher-1', key, data, savedAt: Date.now() }),
    );
  });

/** Answers about two classes and three learners. */
function fill() {
  restart();
  keep('classes', classes('s1', 's2'));
  keep('overview/s1', answers.overview('s1'));
  keep('overview/s2', answers.overview('s2'));
  keep('module/s2/lv1', answers.module());
  keep('lesson/s2/ls1', answers.quiz());
  keep('quiz/s2/lv1', answers.quiz());
  keep('lesson/s1/ls1', answers.quiz());
  keep('learner/st1', learner('s1'));
  keep('learner/st2', learner('s2', 'Second'));
  keep('learner/st3', learner(null, 'Third'));
}

/** The list arrives, as a page that shows the classes asks for it. */
async function listArrives(...ids: string[]) {
  serve('teacher/classes', ok(classes(...ids)));
  const page = mount(hooks.useTeacherClasses);
  await settle();
  await act(() => page.now.refresh());
  await settle();
  page.unmount();
}

main(async () => {
  await check('a class removed: what is kept about it goes, on the device too', async () => {
    fill();
    await written();
    assert.ok(disk.get('persist:teacherPages')!.includes('Second'));
    await listArrives('s1');
    await written();
    assert.deepEqual(keptKeys(), [
      'classes',
      'learner/st1',
      'learner/st3',
      'lesson/s1/ls1',
      'overview/s1',
    ]);
    assert.ok(!disk.get('persist:teacherPages')!.includes('Second'));
  });

  await check('a class added: nothing goes', async () => {
    fill();
    const before = keptKeys();
    await listArrives('s1', 's2', 's3');
    assert.deepEqual(keptKeys(), before);
  });

  await check('no class left: only the list and what names no class stay', async () => {
    fill();
    await listArrives();
    assert.deepEqual(keptKeys(), ['classes', 'learner/st3']);
  });

  await check('a learner who moved to a class that is still there stays', async () => {
    fill();
    keep('learner/st1', learner('s2'));
    await listArrives('s2');
    assert.ok(keptKeys().includes('learner/st1'));
  });

  async function openLearner() {
    restart();
    keep('classes', classes('s1', 's2'));
    serve(LEARNER, ok(learner('s2')));
    const page = mount(hooks.useTeacherLearner, 'st1');
    await settle();
    server.requests = [];
    return page;
  }

  await check('the learner’s page that is open loses its answer and asks again, once', async () => {
    const page = await openLearner();
    serve(LEARNER, ok(learner('s1', 'Moved')));
    server.hold = true;
    serve('teacher/classes', ok(classes('s1')));
    const list = mount(hooks.useTeacherClasses);
    act(() => {
      list.now.refresh();
    });
    await release(1);
    assert.equal(count(LEARNER), 1);
    assert.equal(page.now.data, undefined);
    assert.equal(page.now.loading, true);
    await release();
    assert.equal(page.now.data!.learner.firstname, 'Moved');
    assert.equal(count(LEARNER), 1);
    list.unmount();
  });

  await check('and says so when there is nothing to ask for, without asking round and round', async () => {
    const page = await openLearner();
    serve(LEARNER, { status: 404, body: { error: true } });
    await listArrives('s1');
    await settle();
    assert.equal(page.now.gone, true);
    assert.equal(page.now.loading, false);
    assert.equal(count(LEARNER), 1);
  });

  await check('a request that fails leaves it saying so, not loading', async () => {
    const page = await openLearner();
    serve(LEARNER, { network: true });
    await listArrives('s1');
    await settle();
    assert.equal(page.now.loading, false);
    assert.notEqual(page.now.unavailable, null);
    assert.equal(count(LEARNER), 1);
  });

  await check('a server that keeps naming a class that is not listed is asked once for each list', async () => {
    const page = await openLearner();
    await listArrives('s1');
    await settle();
    assert.equal(count(LEARNER), 1);
    assert.equal(page.now.data!.learner.class!.standardid, 's2');
  });

  await check('a page that is not looked at asks when it is', async () => {
    const page = await openLearner();
    page.blur();
    await listArrives('s1');
    await settle();
    assert.equal(count(LEARNER), 0);
    page.focus();
    await settle();
    assert.equal(count(LEARNER), 1);
  });

  await check('a page that is told its answer is gone does not ask again for that', async () => {
    const page = await openLearner();
    serve(LEARNER, { status: 404, body: { error: true } });
    await act(() => page.now.refresh());
    await settle();
    assert.equal(page.now.gone, true);
    assert.equal(count(LEARNER), 1);
  });

  await check('My class of a removed class moves to the one there is', async () => {
    restart();
    act(() => {
      store.dispatch(TeacherChoiceActions.chooseClass('s2'));
    });
    serve('teacher/classes', ok(classes('s1', 's2')));
    serve('teacher/classes/s2/overview', ok(answers.overview('s2')));
    serve('teacher/classes/s1/overview', ok(answers.overview('s1')));
    const page = mount(hooks.useTeacherOverview);
    await settle();
    await settle();
    assert.equal(page.now.data!.class.standardid, 's2');
    serve('teacher/classes', ok(classes('s1')));
    serve('teacher/classes/s2/overview', { status: 404, body: { error: true } });
    await act(() => page.now.refresh());
    await settle();
    await settle();
    assert.equal(page.now.data!.class.standardid, 's1');
    assert.equal(state().teacherChoice.classId, null);
    assert.deepEqual(keptKeys(), ['classes', 'overview/s1']);
  });

  await check('a list with nothing usable in it still ends the asking', async () => {
    restart();
    act(() => {
      store.dispatch(TeacherChoiceActions.chooseClass('s2'));
    });
    serve('teacher/classes', ok({ ...classes(), classes: [null] }));
    const page = mount(hooks.useTeacherClasses);
    await settle();
    assert.equal(page.now.refreshing, false);
    assert.equal(page.now.loading, false);
    assert.equal(state().teacherChoice.classId, null);
  });
});
