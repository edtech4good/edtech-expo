/**
 * Learners on a phone: its screen reader does not hear a text nobody sees, so
 * what a search found is announced, once the typing has stopped.
 */
import { act, assert, look, show, start, t, world } from './support/pageWorld';
import { state } from '../../../components/ui/__tests__/a11yHarness';
import { check, main } from './support/checks';
import { answers } from './support/answers';
import { learner } from './support/learners';

// Before the screen is read: the announcer looks once at where it runs.
state.os = 'android';
const Screen = require('../LearnersScreen').default;
const { RN } = require('../../../components/ui/__tests__/a11yHarness');

const wait = (ms: number) => act(() => new Promise<void>(done => setTimeout(done, ms)));

function open() {
  start();
  state.announcements.length = 0;
  const data = answers.overview();
  data.learners = [learner('Anna'), learner('Hanna'), learner('Bela')];
  data.totals.learners = 3;
  Object.assign(world.overview, { data });
  const page = show(Screen);
  const line = () =>
    page.r.root.findAll((n: any) => n.type === RN.Text && n.props.testID === 'teacher-search-result')[0];
  return { page, line };
}

main(async () => {
  await check('the number found is said half a second after the last letter, once', async () => {
    const { page } = open();
    page.type('a');
    await wait(300);
    page.type('an');
    await wait(300);
    assert.deepEqual(state.announcements, [], 'not while typing');
    page.type('ann');
    await wait(300);
    assert.deepEqual(state.announcements, [], 'counted from the last letter');
    await wait(400);
    assert.deepEqual(state.announcements, [t('teacher.countLearners', { count: 2 })]);
    page.close();
  });

  await check('that nobody was found is said once: announced, and no live region', async () => {
    const { page, line } = open();
    page.type('zz');
    await wait(700);
    assert.deepEqual(state.announcements, [t('teacher.learners.noMatch', { text: 'zz' })]);
    assert.equal(line().props.accessibilityLiveRegion, 'none');
    page.close();
  });

  await check('nothing is said for an empty field, a new order, or after it was emptied', async () => {
    const { page } = open();
    page.press('teacher-sort-progress');
    await wait(700);
    page.type('an');
    page.type('');
    await wait(700);
    page.type('   ');
    await wait(700);
    assert.deepEqual(state.announcements, []);
    page.close();
  });

  await check('nothing is said after the page was left, or on coming back', async () => {
    const { page } = open();
    page.type('ann');
    await wait(200);
    look.away();
    await wait(600);
    assert.deepEqual(state.announcements, []);
    look.back();
    await wait(700);
    assert.deepEqual(state.announcements, []);
    page.close();
  });

  await check('a page behind another says nothing of a refresh or of a new language', async () => {
    const { page } = open();
    page.type('ann');
    await wait(700);
    const said = [t('teacher.countLearners', { count: 2 })];
    assert.deepEqual(state.announcements, said);
    look.away();
    // A refresh from another page finds one more.
    const data = answers.overview();
    data.learners = [learner('Anna'), learner('Hanna'), learner('Annabel')];
    data.totals.learners = 3;
    world.overview = { ...world.overview, data };
    page.update();
    await wait(700);
    assert.deepEqual(state.announcements, said);
    // The language is changed on Profile.
    state.language = 'km';
    page.update();
    await wait(700);
    assert.deepEqual(state.announcements, said);
    look.back();
    await wait(700);
    assert.deepEqual(state.announcements, said);
    // Shown again, what is searched for is said as before.
    page.type('anna');
    await wait(700);
    assert.deepEqual(state.announcements, [...said, t('teacher.countLearners', { count: 3 })]);
    state.language = 'en';
    page.close();
  });
});
