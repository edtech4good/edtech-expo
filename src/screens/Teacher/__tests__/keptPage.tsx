/**
 * A teacher's page after the app was closed and opened again: what was there,
 * the note saying from when it is only once it cannot be brought up to date,
 * and Retry. The real Scores page over the app's reducers and data hooks.
 */
import {
  act,
  assert,
  begin,
  check,
  h,
  lesson,
  main,
  module_,
  moduleAnswer,
  ok,
  open,
  paths,
  quiz,
  serve,
  serveClass,
  server,
  settle,
} from './support/scoresWorld';
import { reboot, release, world, written } from './support/teacherWorld';

const ScoresScreen = require('../ScoresScreen').default;
const page = () => open(() => h(ScoresScreen));

function serveAll() {
  serveClass([module_('lv1', 3, 'Counting')]);
  serve(paths.module('lv1'), ok(moduleAnswer([lesson(1, 'Count to five', [quiz('a')])])));
}

/** A first visit with a connection, then the app closed. */
async function visited() {
  serveAll();
  const first = await page();
  assert.ok(first.texts().includes('Count to five'));
  assert.ok(!first.has('teacher-saved-note'), 'no note over a fresh answer');
  await written();
  act(() => first.r.unmount());
  await reboot();
  server.requests = [];
}

const down = () => {
  for (const path of [paths.classes, paths.overview(), paths.module('lv1')]) {
    serve(path, { network: true });
  }
};

main(async () => {
  for (const [look, language] of [
    ['kids', 'en'],
    ['corporate', 'km'],
  ] as const) {
    await check(`${look}, ${language}: opened with a connection: no note before the answer or after`, async () => {
      begin(look, language);
      await visited();
      server.hold = true;
      const p = await page();
      assert.ok(p.texts().includes('Count to five'), 'what was there');
      assert.ok(!p.has('teacher-saved-note'), 'no note while it may be answered');
      server.hold = false;
      await release();
      await settle();
      assert.ok(p.texts().includes('Count to five'));
      assert.ok(!p.has('teacher-saved-note'));
      act(() => p.r.unmount());
    });

    await check(`${look}, ${language}: opened without a connection: the page, the note at once, Retry`, async () => {
      begin(look, language);
      await visited();
      down();
      server.hold = true;
      world.offline = true;
      const p = await page();
      assert.ok(p.texts().includes('Count to five'), 'what was there');
      assert.ok(p.has('teacher-saved-note'), 'with the note before anything has answered');
      // The requests fail, as they do without a connection.
      server.hold = false;
      await release();
      await p.rerender();
      assert.ok(p.texts().includes('Count to five'));
      assert.ok(p.has('teacher-saved-note'));
      assert.ok(p.has('teacher-saved-retry'));
      assert.ok(!p.has('teacher-loading'));
      assert.ok(server.requests.includes(paths.module('lv1')), 'and it was asked for again');

      serveAll();
      world.offline = false;
      await p.press('teacher-saved-retry');
      await settle();
      assert.ok(!p.has('teacher-saved-note'), 'gone with a new answer');
      act(() => p.r.unmount());
    });

    await check(`${look}, ${language}: the request fails on a connection that is there: the note comes then`, async () => {
      begin(look, language);
      await visited();
      down();
      server.hold = true;
      const p = await page();
      assert.ok(!p.has('teacher-saved-note'));
      server.hold = false;
      await release();
      await p.rerender();
      assert.ok(p.texts().includes('Count to five'));
      assert.ok(p.has('teacher-saved-note'));
      assert.ok(p.has('teacher-saved-retry'));
      act(() => p.r.unmount());
    });
  }
});
