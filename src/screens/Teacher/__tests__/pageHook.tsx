/**
 * useTeacherPage: when it asks, what it shows meanwhile, what a failure or a
 * 404 does, and whose answer is kept. The real hook over the app's reducers
 * and Api class.
 */
import assert from 'node:assert/strict';
import { check, main } from './support/checks';
import { answers, ASOF } from './support/answers';
import {
  act,
  app,
  clock,
  mount,
  ok,
  release,
  restart,
  serve,
  server,
  setClock,
  settle,
  signIn,
  signOut,
  store,
  world,
  api,
} from './support/teacherWorld';

const useTeacherPage = require('../../../services/hooks/useTeacherPage').default;
const { getTeacherEntry } = require('../../../redux/slices/TeacherPagesSlice');
const { TEACHER_FRESH_MS } = require('../../../services/teacherFlow');

const entry = (key: string, owner = 'teacher-1') => getTeacherEntry(owner, key)(store.getState());
const useOverview = (id: string | null) =>
  useTeacherPage(id ? `overview/${id}` : null, () => api.fetchTeacherOverview(id as string));
const PATH = (id: string) => `teacher/classes/${id}/overview`;

/** A first visit that has been answered. */
async function answered(id = 's1') {
  restart();
  serve(PATH(id), ok(answers.overview(id)));
  const page = mount(useOverview, id);
  await settle();
  server.requests = [];
  return page;
}

main(async () => {
  await check('first visit: loading, one request, then the answer, with the server\'s time as now', async () => {
    restart();
    setClock(Date.parse(ASOF) + 5_000);
    serve(PATH('s1'), ok(answers.overview('s1')));
    server.hold = true;
    const page = mount(useOverview, 's1');
    assert.equal(page.seen[0].loading, true, 'loading from the first draw');
    assert.equal(page.seen[0].unavailable, null);
    await settle();
    assert.equal(page.now.loading, true);
    assert.equal(page.now.refreshing, false);
    assert.equal(page.now.data, undefined);
    await release();
    assert.deepEqual(server.requests, [PATH('s1')]);
    assert.equal(page.now.loading, false);
    assert.equal(page.now.data.class.standardid, 's1');
    assert.equal(page.now.stale, false);
    assert.equal(page.now.gone, false);
    assert.equal(page.now.unavailable, null);
    assert.equal(page.now.now.toISOString(), ASOF);
    assert.equal(entry('overview/s1').savedAt, Date.now());
  });

  await check('an answer that arrives an hour later is kept as of the moment it was asked for', async () => {
    restart();
    setClock(Date.parse(ASOF));
    serve(PATH('s1'), ok(answers.overview('s1')));
    server.hold = true;
    const page = mount(useOverview, 's1');
    await settle();
    const sent = Date.now();
    setClock(sent + 3_600_000);
    await release();
    assert.equal(entry('overview/s1').savedAt, sent);
    assert.equal(page.now.now.getTime(), Date.parse(ASOF) + 3_600_000);
  });

  await check('reasons and certificates of kinds the app does not know are dropped on arrival', async () => {
    restart();
    const data = answers.overview('s1') as any;
    const stray = { reason: 'something_new' };
    data.learners[0].reasons = [stray, { reason: 'not_started' }, { reason: 'toString' }];
    data.newcertificates = [
      { studentid: 'st1', scope: 'level', scopeid: 'a' },
      { studentid: 'st1', scope: 'school', scopeid: 'b' },
    ];
    serve(PATH('s1'), ok(data));
    const page = mount(useOverview, 's1');
    await settle();
    assert.deepEqual(page.now.data.learners[0].reasons, [{ reason: 'not_started' }]);
    assert.deepEqual(page.now.data.newcertificates.map((c: any) => c.scopeid), ['a']);

    const one = answers.learner() as any;
    one.reasons = [stray];
    one.certificates = [{ scope: 'school', scopeid: 'b' }, { scope: 'curriculum', scopeid: 'c' }];
    serve('teacher/learners/st1', ok(one));
    const learnerPage = mount(
      (id: string) => useTeacherPage(`learner/${id}`, () => api.fetchTeacherLearner(id)),
      'st1',
    );
    await settle();
    assert.deepEqual(learnerPage.now.data.reasons, []);
    assert.deepEqual(learnerPage.now.data.certificates.map((c: any) => c.scopeid), ['c']);
  });

  await check('a second visit within 15 s shows what is kept and asks nothing', async () => {
    const first = await answered();
    first.unmount();
    clock.skew = TEACHER_FRESH_MS - 1000;
    const page = mount(useOverview, 's1');
    assert.equal(page.seen[0].data.class.standardid, 's1', 'there at the first draw');
    await settle();
    assert.deepEqual(server.requests, []);
    assert.equal(page.now.refreshing, false);
  });

  await check('after 15 s: the kept answer stays while it is asked again', async () => {
    const first = await answered();
    first.unmount();
    clock.skew = TEACHER_FRESH_MS + 1000;
    server.hold = true;
    const page = mount(useOverview, 's1');
    await settle();
    assert.equal(server.requests.length, 1);
    assert.equal(page.now.refreshing, true);
    assert.equal(page.now.loading, false);
    assert.equal(page.now.data.class.standardid, 's1');
    await release();
    assert.equal(page.now.refreshing, false);
    assert.ok(Math.abs(entry('overview/s1').savedAt - Date.now()) < 5000, 'saved anew');
  });

  await check('a page that gets focus again asks only when the answer is older than 15 s', async () => {
    const page = await answered();
    page.blur();
    clock.skew = TEACHER_FRESH_MS - 1000;
    page.focus();
    await settle();
    assert.equal(server.requests.length, 0);
    page.blur();
    clock.skew = TEACHER_FRESH_MS + 1000;
    await settle();
    assert.equal(server.requests.length, 0, 'nothing while it is not looked at');
    page.focus();
    await settle();
    assert.equal(server.requests.length, 1);
  });

  /** The app leaves the front and comes back. */
  async function comeBack() {
    act(() => {
      app.emit('background');
      app.emit('active');
    });
    await settle();
  }

  await check('the app coming back to the front asks when the answer is older than 15 s', async () => {
    const page = await answered();
    clock.skew = TEACHER_FRESH_MS - 1000;
    await comeBack();
    assert.equal(server.requests.length, 0);
    clock.skew = TEACHER_FRESH_MS + 1000;
    await settle();
    assert.equal(server.requests.length, 0, 'nothing while it is away');
    act(() => {
      app.emit('background');
      app.emit('inactive');
    });
    await settle();
    assert.equal(server.requests.length, 0, 'only the front counts');
    await comeBack();
    assert.equal(server.requests.length, 1);
    assert.ok(Math.abs(entry('overview/s1').savedAt - Date.now()) < 5000, 'saved anew');
  });

  await check('coming back also asks when the last request failed, however new the answer', async () => {
    const page = await answered();
    serve(PATH('s1'), { status: 500 });
    await act(async () => {
      await page.now.refresh();
    });
    server.requests = [];
    await comeBack();
    assert.equal(server.requests.length, 1);
  });

  await check('a page without the focus does nothing when the app comes back', async () => {
    const page = await answered();
    assert.equal(app.listening(), 1);
    page.blur();
    assert.equal(app.listening(), 0);
    clock.skew = TEACHER_FRESH_MS + 1000;
    await comeBack();
    assert.deepEqual(server.requests, []);
    page.focus();
    await settle();
    assert.equal(server.requests.length, 1, 'opening it asks');
    page.unmount();
    assert.equal(app.listening(), 0);
  });

  await check('a clock set back since the answer arrived: opening the page or coming back asks', async () => {
    const page = await answered();
    page.blur();
    clock.skew = -3_600_000;
    page.focus();
    await settle();
    assert.equal(server.requests.length, 1);
    // The new answer has the new clock's time; set it back again.
    server.requests = [];
    clock.skew = -7_200_000;
    await comeBack();
    assert.equal(server.requests.length, 1);
  });

  const HOUR = 3_600_000;
  const DAY = 24 * HOUR;
  const asof = Date.parse(ASOF);
  const nowOf = (page: { now: { now: Date } }) => page.now.now.getTime();

  /** An answer that arrived when the device's clock showed `device`. */
  async function arrivedAt(device: number, data: unknown = answers.overview('s1')) {
    restart();
    setClock(device);
    serve(PATH('s1'), ok(data));
    const page = mount(useOverview, 's1');
    await settle();
    return page;
  }

  const CLOCKS: Array<[string, number]> = [
    ['right', asof],
    ['26 hours ahead', asof + 26 * HOUR],
    ['26 hours behind', asof - 26 * HOUR],
  ];
  for (const [name, device] of CLOCKS) {
    await check(`with the device's clock ${name}, now is the server's time and what has passed`, async () => {
      const page = await arrivedAt(device);
      assert.equal(nowOf(page), asof);
      setClock(device + 60_000);
      page.rerender();
      assert.equal(nowOf(page), asof + 60_000);
    });
  }

  await check('a clock set back while the page is open: now is the time of the answer', async () => {
    const page = await arrivedAt(asof + HOUR);
    setClock(asof - 2 * HOUR);
    page.rerender();
    assert.equal(nowOf(page), asof);
  });

  await check('a kept answer two days old, on a device with a wrong clock', async () => {
    const device = asof + 26 * HOUR;
    const first = await arrivedAt(device);
    first.unmount();
    setClock(device + 2 * DAY);
    server.hold = true;
    const page = mount(useOverview, 's1');
    assert.equal(page.seen[0].now.getTime(), asof + 2 * DAY);
    await release();
  });

  await check('without an answer, or with a time that cannot be read, now is the device\'s', async () => {
    const page = await arrivedAt(asof + HOUR, { ...answers.overview('s1'), asof: 'not a time' });
    assert.ok(page.now.data, 'the answer is shown');
    assert.equal(nowOf(page), asof + HOUR);
    restart();
    setClock(asof + DAY);
    const none = mount(useOverview, null);
    assert.equal(nowOf(none), asof + DAY);
  });

  await check('refresh asks whatever the age, and joins a request that is out', async () => {
    const page = await answered();
    server.hold = true;
    let settled = 0;
    await act(async () => {
      page.now.refresh().then(() => (settled += 1));
      page.now.refresh().then(() => (settled += 1));
    });
    await settle();
    assert.equal(server.requests.length, 1);
    assert.equal(settled, 0);
    await release();
    assert.equal(settled, 2);
  });

  const FAILURES: Array<[string, any, 'needsConnection' | 'unavailable']> = [
    ['no connection', { network: true }, 'needsConnection'],
    ['a 500', { status: 500, body: { error: true } }, 'unavailable'],
    ['error: true', { body: { error: true, data: answers.overview() } }, 'unavailable'],
    ['no data', { body: { error: false } }, 'unavailable'],
    ['data without its learners', { body: { data: { ...answers.overview(), learners: undefined } } }, 'unavailable'],
    ['a learner without reasons', { body: { data: { ...answers.overview(), learners: [{ studentid: 'x' }] } } }, 'unavailable'],
  ];
  for (const [name, served, reason] of FAILURES) {
    await check(`${name}, with an answer kept: it stays, marked stale`, async () => {
      const page = await answered();
      const { savedAt } = entry('overview/s1');
      serve(PATH('s1'), served);
      clock.skew = 60_000;
      await act(async () => {
        await page.now.refresh();
      });
      assert.equal(page.now.stale, true);
      assert.equal(page.now.data.class.standardid, 's1');
      assert.equal(page.now.data.learners.length, 1);
      assert.equal(entry('overview/s1').savedAt, savedAt);
      assert.equal(page.now.unavailable, null);
      assert.equal(page.now.loading, false);
      // The note stays while it is tried again, and goes with a good answer.
      serve(PATH('s1'), ok(answers.overview('s1')));
      server.hold = true;
      await act(async () => {
        page.now.refresh();
      });
      assert.equal(page.now.stale, true);
      assert.equal(page.now.refreshing, true);
      await release();
      assert.equal(page.now.stale, false);
    });

    await check(`${name}, with nothing kept: ${reason}`, async () => {
      restart();
      serve(PATH('s1'), served);
      const page = mount(useOverview, 's1');
      await settle();
      assert.equal(page.now.unavailable, reason);
      assert.equal(page.now.loading, false);
      assert.equal(page.now.stale, false);
      assert.equal(page.now.data, undefined);
      assert.equal(page.now.gone, false);
      assert.equal(entry('overview/s1'), undefined);
      // Retry: loading again, then the answer.
      serve(PATH('s1'), ok(answers.overview('s1')));
      server.hold = true;
      await act(async () => {
        page.now.refresh();
      });
      assert.equal(page.now.loading, true);
      assert.equal(page.now.unavailable, null);
      await release();
      assert.equal(page.now.data.class.standardid, 's1');
    });
  }

  await check('a page whose last request failed asks again when it is opened, however new the answer', async () => {
    const page = await answered();
    serve(PATH('s1'), { status: 500 });
    await act(async () => {
      await page.now.refresh();
    });
    server.requests = [];
    page.blur();
    page.focus();
    await settle();
    assert.equal(server.requests.length, 1);
  });

  await check('404: what was kept is dropped, the page is gone', async () => {
    const page = await answered();
    serve(PATH('s1'), { status: 404, body: { error: true } });
    await act(async () => {
      await page.now.refresh();
    });
    assert.equal(entry('overview/s1'), undefined);
    assert.equal(page.now.gone, true);
    assert.equal(page.now.unavailable, 'unavailable');
    assert.equal(page.now.data, undefined);
    assert.equal(page.now.loading, false);
    assert.equal(page.now.stale, false);
  });

  await check('offline with nothing kept says so at once; with something kept it does not', async () => {
    restart();
    serve(PATH('s1'), ok(answers.overview('s1')));
    server.hold = true;
    world.offline = true;
    const page = mount(useOverview, 's1');
    assert.equal(page.now.unavailable, 'needsConnection');
    assert.equal(page.now.loading, false);
    server.hold = false;
    await release();
    page.rerender();
    assert.equal(page.now.unavailable, null);
  });

  await check('the connection coming back asks again', async () => {
    restart();
    serve(PATH('s1'), { network: true });
    world.offline = true;
    const page = mount(useOverview, 's1');
    await settle();
    server.requests = [];
    serve(PATH('s1'), ok(answers.overview('s1')));
    page.rerender();
    await settle();
    assert.equal(server.requests.length, 0, 'still offline');
    world.offline = false;
    page.rerender();
    await settle();
    assert.equal(server.requests.length, 1);
    assert.equal(page.now.data.class.standardid, 's1');
  });

  await check('a change of key asks, even for a kept answer', async () => {
    restart();
    serve(PATH('s1'), ok(answers.overview('s1')));
    serve(PATH('s2'), ok(answers.overview('s2')));
    const other = mount(useOverview, 's2');
    await settle();
    other.unmount();
    const page = mount(useOverview, 's1');
    await settle();
    server.requests = [];
    server.hold = true;
    page.rerender('s2');
    await settle();
    assert.equal(page.now.data.class.standardid, 's2', 'the kept one at once');
    assert.deepEqual(server.requests, [PATH('s2')]);
    await release();
  });

  await check('a change of class while a request is out: the answer is kept, not shown', async () => {
    restart();
    serve(PATH('s1'), ok(answers.overview('s1')));
    serve(PATH('s2'), ok(answers.overview('s2')));
    server.hold = true;
    const page = mount(useOverview, 's1');
    await settle();
    page.rerender('s2');
    await settle();
    assert.equal(server.requests.length, 2);
    await release(1);
    assert.equal(entry('overview/s1').data.class.standardid, 's1');
    assert.equal(page.now.data, undefined);
    assert.equal(page.now.loading, true);
    await release();
    assert.equal(page.now.data.class.standardid, 's2');
    const shown = page.seen.map(a => a.data?.class.standardid).filter(Boolean);
    assert.ok(!shown.includes('s1'), 'never shown on the other class\'s page');
  });

  await check('sign-out while a request is out: the answer is dropped', async () => {
    restart();
    serve(PATH('s1'), ok(answers.overview('s1')));
    server.hold = true;
    mount(useOverview, 's1').unmount();
    await settle();
    assert.equal(server.held.length, 1, 'the request is out');
    act(() => {
      signOut();
    });
    await release();
    assert.deepEqual((store.getState() as any).teacherPages.entries, {});
  });

  await check('also when the same teacher has signed in again meanwhile', async () => {
    restart();
    serve(PATH('s1'), ok(answers.overview('s1')));
    server.hold = true;
    mount(useOverview, 's1').unmount();
    await settle();
    assert.equal(server.held.length, 1, 'the request is out');
    act(() => {
      signOut();
      signIn('teacher-1');
    });
    await release();
    assert.equal(entry('overview/s1'), undefined);
  });

  await check('an answer for one teacher never reaches another', async () => {
    restart();
    serve(PATH('s1'), ok(answers.overview('s1')));
    server.hold = true;
    mount(useOverview, 's1').unmount();
    await settle();
    assert.equal(server.held.length, 1, 'the request is out');
    act(() => {
      signIn('teacher-2');
    });
    await release();
    assert.equal(entry('overview/s1'), undefined);
    assert.equal(entry('overview/s1', 'teacher-2'), undefined);
  });

  await check('another teacher on the same device sees nothing of the first one\'s', async () => {
    const first = await answered();
    first.unmount();
    act(() => {
      signOut();
      signIn('teacher-2');
    });
    server.hold = true;
    const page = mount(useOverview, 's1');
    await settle();
    assert.equal(page.seen.filter(a => a.data).length, 0);
    assert.equal(page.now.loading, true);
    assert.equal(server.requests.length, 1);
    await release();
  });

  await check('two pages with one key ask once and both get the answer and the failure', async () => {
    restart();
    serve(PATH('s1'), ok(answers.overview('s1')));
    server.hold = true;
    const a = mount(useOverview, 's1');
    const b = mount(useOverview, 's1');
    await settle();
    assert.equal(server.requests.length, 1);
    await release();
    assert.ok(a.now.data && b.now.data);
    server.hold = false;
    serve(PATH('s1'), { status: 500 });
    await act(async () => {
      await a.now.refresh();
    });
    assert.equal(b.now.stale, true);
  });

  await check('a request that throws at once does not stay "out"', async () => {
    restart();
    let calls = 0;
    const page = mount(() =>
      useTeacherPage('classes', () => {
        calls += 1;
        throw new Error('at once');
      }),
    );
    await settle();
    await act(async () => {
      await page.now.refresh();
    });
    assert.equal(calls, 2);
    assert.equal(page.now.unavailable, 'unavailable');
  });

  await check('no key asks nothing and says nothing', async () => {
    restart();
    const page = mount(useOverview, null);
    await act(async () => {
      await page.now.refresh();
    });
    assert.deepEqual(server.requests, []);
    assert.equal(page.now.loading, false);
    assert.equal(page.now.unavailable, null);
    assert.equal(page.now.data, undefined);
  });

  await check('each of the six kinds of answer is checked for its parts', () => {
    const { isCompleteTeacherAnswer: complete } = require('../../../services/teacherFlow');
    const GOOD: Array<[string, any, string]> = [
      ['classes', answers.classes(), 'classes'],
      ['overview/s', answers.overview(), 'modules'],
      ['learner/s', answers.learner(), 'quizzes'],
      ['module/s/v', answers.module(), 'lessons'],
      ['lesson/s/l', answers.quiz(), 'quizzes'],
      ['quiz/s/v', answers.quiz(false), 'learners'],
    ];
    for (const [key, data, part] of GOOD) {
      assert.equal(complete(key, data), true, key);
      assert.equal(complete(key, { ...data, [part]: undefined }), false, `${key} without ${part}`);
      assert.equal(complete(key, { ...data, asof: undefined }), false, `${key} without asof`);
    }
    const module = answers.module();
    assert.equal(complete('module/s/v', { ...module, levelquiz: undefined }), false);
  });
});
