/** A learner who has left: what was kept for them is dropped. */
import assert from 'node:assert/strict';
import { check, main } from './support/checks';
import { answers } from './support/answers';
import { mount, ok, restart, serve, settle, act, store } from './support/teacherWorld';

const { useTeacherLearner } = require('../../../services/hooks/useTeacher') as typeof import('../../../services/hooks/useTeacher');
const { getTeacherEntry } = require('../../../redux/slices/TeacherPagesSlice');

const kept = () => getTeacherEntry('teacher-1', 'learner/st1')(store.getState());

main(async () => {
  await check('a 404 leaves nothing to show, says gone, and drops the kept answer', async () => {
    restart();
    serve('teacher/learners/st1', ok(answers.learner()));
    const page = mount(useTeacherLearner, 'st1');
    await settle();
    assert.ok(kept());
    serve('teacher/learners/st1', { status: 404, body: { error: true } });
    await act(() => page.now.refresh());
    await settle();
    assert.equal(kept(), undefined);
    assert.equal(page.now.data, undefined);
    assert.equal(page.now.gone, true);
    assert.equal(page.now.unavailable, 'unavailable');
  });
});
