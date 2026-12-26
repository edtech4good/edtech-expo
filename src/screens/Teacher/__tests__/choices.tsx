/**
 * The chosen class and module, and the hooks of the six pages: which class is
 * current, what a gone class does, which module shows first, and which
 * request each page makes.
 */
import assert from 'node:assert/strict';
import { check, main } from './support/checks';
import { answers, module_ } from './support/answers';
import {
  act,
  clock,
  mount,
  ok,
  release,
  restart,
  serve,
  server,
  settle,
  store,
} from './support/teacherWorld';

const T = require('../../../services/hooks/useTeacher');
const { TeacherChoiceActions: Choice, getTeacherChoice } = require('../../../redux/slices/TeacherChoiceSlice');
const { defaultModule } = require('../logic/modules');

const chosen = () => getTeacherChoice(store.getState());
const overviewPath = (id: string) => `teacher/classes/${id}/overview`;

function school(classes: Array<[string, string, number]> = [['s1', 'Class 1A', 3], ['s2', 'Class 2B', 1]]) {
  serve('teacher/classes', ok(answers.classes(classes)));
  classes.forEach(([id]) => serve(overviewPath(id), ok(answers.overview(id))));
}

const usePageOfClass = () => ({ cls: T.useTeacherClass(), overview: T.useTeacherOverview() });

main(async () => {
  await check('nothing chosen: the first class is current and its overview is asked for', async () => {
    restart();
    school();
    const page = mount(usePageOfClass);
    assert.equal(page.now.overview.loading, true);
    await settle();
    assert.equal(page.now.cls.current.standardid, 's1');
    assert.equal(page.now.cls.classes.length, 2);
    assert.equal(page.now.overview.data.class.standardid, 's1');
    assert.deepEqual(server.requests, ['teacher/classes', overviewPath('s1')]);
    assert.equal(chosen().classId, null, 'the default is not written as a choice');
  });

  await check('choosing a class shows it, and the choice is what is current', async () => {
    restart();
    school();
    const page = mount(usePageOfClass);
    await settle();
    act(() => page.now.cls.choose('s2'));
    await settle();
    assert.equal(chosen().classId, 's2');
    assert.equal(page.now.cls.current.standardid, 's2');
    assert.equal(page.now.overview.data.class.standardid, 's2');
  });

  await check('a chosen class that is not in a fresh list is no longer chosen', async () => {
    restart();
    school();
    const page = mount(usePageOfClass);
    await settle();
    act(() => page.now.cls.choose('s2'));
    await settle();
    school([['s1', 'Class 1A', 3]]);
    await act(async () => {
      await page.now.cls.answer.refresh();
    });
    await settle();
    assert.equal(chosen().classId, null);
    assert.equal(page.now.cls.current.standardid, 's1');
    assert.equal(page.now.overview.data.class.standardid, 's1');
  });

  await check('a list that could not be read again keeps the choice', async () => {
    restart();
    school();
    const page = mount(usePageOfClass);
    await settle();
    act(() => page.now.cls.choose('s2'));
    await settle();
    serve('teacher/classes', { status: 500 });
    await act(async () => {
      await page.now.cls.answer.refresh();
    });
    assert.equal(page.now.cls.answer.stale, true);
    assert.equal(chosen().classId, 's2');
    assert.equal(page.now.cls.current.standardid, 's2');
  });

  await check('no classes: loaded, no current class, nothing else asked', async () => {
    restart();
    school([]);
    const page = mount(usePageOfClass);
    await settle();
    assert.equal(page.now.cls.current, undefined);
    assert.deepEqual(page.now.cls.classes, []);
    assert.deepEqual(page.now.cls.answer.data.classes, []);
    assert.equal(page.now.overview.loading, false);
    assert.equal(page.now.overview.unavailable, null);
    assert.equal(page.now.overview.data, undefined);
    assert.deepEqual(server.requests, ['teacher/classes']);
  });

  await check('one class: it is current', async () => {
    restart();
    school([['s9', 'Class 9', 2]]);
    const page = mount(usePageOfClass);
    await settle();
    assert.equal(page.now.cls.current.standardid, 's9');
    assert.equal(page.now.cls.classes.length, 1);
  });

  await check('while there is no class list, a page of the class carries its states', async () => {
    restart();
    serve('teacher/classes', { network: true });
    const page = mount(usePageOfClass);
    await settle();
    assert.equal(page.now.overview.unavailable, 'needsConnection');
    assert.equal(page.now.overview.loading, false);
    school();
    await act(async () => {
      await page.now.overview.refresh();
    });
    await settle();
    assert.equal(page.now.overview.data.class.standardid, 's1');
  });

  await check('refresh on a page of the class asks for the classes too', async () => {
    restart();
    school();
    const page = mount(usePageOfClass);
    await settle();
    server.requests = [];
    await act(async () => {
      await page.now.overview.refresh();
    });
    assert.deepEqual([...server.requests].sort(), ['teacher/classes', overviewPath('s1')]);
  });

  await check('a class that answers 404 has the list read again, and the next one shows', async () => {
    restart();
    school();
    const page = mount(usePageOfClass);
    await settle();
    act(() => page.now.cls.choose('s2'));
    await settle();
    school([['s1', 'Class 1A', 3]]);
    serve(overviewPath('s2'), { status: 404 });
    server.requests = [];
    page.blur();
    clock.skew = 60_000;
    // Only the overview is asked by hand: the list follows from its 404.
    serve(overviewPath('s1'), ok(answers.overview('s1')));
    page.focus();
    await settle();
    assert.equal(chosen().classId, null);
    assert.equal(page.now.overview.data.class.standardid, 's1');
  });

  await check('a 404 alone reads the list of classes again, once', async () => {
    restart();
    school();
    serve('teacher/classes/s1/modules/gone', { status: 404 });
    const page = mount(() => T.useTeacherModule('gone'));
    await settle();
    await settle();
    assert.equal(page.now.gone, true);
    assert.equal(page.now.unavailable, 'unavailable');
    assert.equal(server.requests.filter(r => r === 'teacher/classes').length, 2);
  });

  await check('the default module: most learners at it now, else the order they come in', () => {
    const pick = (list: any[]) => defaultModule(list)?.levelid;
    assert.equal(pick([module_('a', 1), module_('b', 3), module_('c', 2)]), 'b');
    assert.equal(pick([module_('a', 3), module_('b', 3)]), 'a');
    assert.equal(pick([module_('a', 0), module_('b', 0)]), 'a');
    assert.equal(pick([]), undefined);
    assert.equal(defaultModule(undefined), undefined);
  });

  await check('the module choice: kept over a change of class when the class has it', async () => {
    restart();
    const one = [module_('lv1', 3), module_('lv2', 0)];
    const two = [module_('lv1', 0), module_('lv2', 1), module_('lv3', 5)];
    const none = [module_('lv3', 0)];
    const page = mount((modules: any[]) => T.useTeacherModuleChoice(modules), one);
    assert.equal(page.now.current.levelid, 'lv1');
    act(() => page.now.choose('lv2'));
    assert.equal(page.now.current.levelid, 'lv2');
    page.rerender(two);
    assert.equal(page.now.current.levelid, 'lv2', 'the other class has it');
    page.rerender(none);
    assert.equal(page.now.current.levelid, 'lv3', 'this one does not: its default');
    assert.equal(chosen().levelId, 'lv2', 'the choice is remembered');
    page.rerender(one);
    assert.equal(page.now.current.levelid, 'lv2');
    act(() => {
      store.dispatch(Choice.chooseLevel(null));
    });
    assert.equal(page.now.current.levelid, 'lv1');
  });

  await check('each page hook makes its own request, of the current class', async () => {
    restart();
    school();
    serve('teacher/learners/st1', ok(answers.learner()));
    serve('teacher/classes/s1/modules/lv1', ok(answers.module()));
    serve('teacher/classes/s1/lessons/ls7', ok(answers.quiz()));
    serve('teacher/classes/s1/modules/lv1/quiz', ok(answers.quiz(false)));
    const learner = mount(() => T.useTeacherLearner('st1'));
    const module = mount(() => T.useTeacherModule('lv1'));
    const lesson = mount(() => T.useTeacherQuiz({ kind: 'lesson', id: 'ls7' }));
    const quiz = mount(() => T.useTeacherQuiz({ kind: 'module', id: 'lv1' }));
    await settle();
    await settle();
    assert.equal(learner.now.data.learner.studentid, 'st1');
    assert.equal(module.now.data.lessons.length, 1);
    assert.equal(lesson.now.data.lesson.lessonid, 'ls7');
    assert.equal(quiz.now.data.lesson, null);
    const kept = Object.keys((store.getState() as any).teacherPages.entries).sort();
    assert.deepEqual(kept, ['classes', 'learner/st1', 'lesson/s1/ls7', 'module/s1/lv1', 'quiz/s1/lv1']);
    assert.equal(server.requests.filter(r => r === 'teacher/classes').length, 1, 'one list for all');
  });

  await check('no id asks nothing', async () => {
    restart();
    school();
    const learner = mount(() => T.useTeacherLearner(undefined));
    const module = mount(() => T.useTeacherModule(undefined));
    const quiz = mount(() => T.useTeacherQuiz({ kind: 'lesson', id: null }));
    await settle();
    assert.deepEqual(server.requests, ['teacher/classes']);
    for (const page of [learner, module, quiz]) {
      assert.equal(page.now.loading, false);
      assert.equal(page.now.data, undefined);
    }
  });
});
