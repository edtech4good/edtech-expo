/**
 * The teacher's answers on the device: what a new start reads back, how long
 * and how much is kept, what a blob that cannot be used costs, and what is in
 * the root blob. The app's reducers over an in-memory storage.
 */
import assert from 'node:assert/strict';
import { check, main } from './support/checks';
import { answers, ASOF } from './support/answers';
import {
  clock,
  disk,
  full,
  mount,
  ok,
  reboot,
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
  writes,
  written,
  api,
} from './support/teacherWorld';

const {
  TeacherPagesActions: Pages,
  getTeacherEntry,
  teacherKeys,
} = require('../../../redux/slices/TeacherPagesSlice');
const Kept = require('../../../redux/teacherPagesPersist') as typeof import('../../../redux/teacherPagesPersist');
const useTeacherPage = require('../../../services/hooks/useTeacherPage').default;
const { utf8Bytes } = require('../../../redux/slices/QuizCacheSlice');

const KEY = 'persist:teacherPages';
const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse(ASOF);

const state = () => store.getState() as any;
const inMemory = () => Object.keys(state().teacherPages.entries).sort();
/** The keys of the answers on the disk. */
const onDisk = (): string[] => {
  const blob = disk.get(KEY);
  return blob ? Object.keys(JSON.parse(JSON.parse(blob).entries)).sort() : [];
};
const everything = () => [...disk.values()].join('\n');
const save = (key: string, data: unknown, savedAt = Date.now(), ownerId = 'teacher-1') =>
  store.dispatch(Pages.save({ ownerId, key, data, savedAt }));
const entry = (key: string) => getTeacherEntry('teacher-1', key)(state());

/** A class of `count` learners with Khmer names. */
function overviewOf(count: number, id = 's1') {
  const answer = answers.overview(id);
  answer.learners = Array.from({ length: count }, (_, i) => ({
    ...answer.learners[0],
    studentid: `st${i}`,
    firstname: `សុខា សំណាង ${i}`,
  }));
  return answer;
}
const sizeOf = (data: unknown): number => utf8Bytes(JSON.stringify(data));

/** A start with nothing on the disk, signed in. */
async function fresh() {
  disk.clear();
  full.clear();
  restart();
  await reboot();
  signIn('teacher-1');
  await written();
  writes.length = 0;
}

async function keepTwo() {
  await fresh();
  save(teacherKeys.classes, answers.classes());
  save(teacherKeys.overview('s1'), overviewOf(2));
  await written();
}

main(async () => {
  await check('a new start reads the answers back, with when each arrived', async () => {
    await fresh();
    save(teacherKeys.overview('s1'), overviewOf(2), NOW - 1000);
    save(teacherKeys.learner('st1'), answers.learner(), NOW);
    await written();
    assert.deepEqual([...disk.keys()].filter(k => /teacher/i.test(k)), [KEY]);
    setClock(NOW);
    await reboot();
    const overview = entry('overview/s1');
    assert.equal(overview.savedAt, NOW - 1000);
    assert.equal(overview.data.learners[1].firstname, 'សុខា សំណាង 1');
    assert.equal(overview.restored, true, 'marked as not answered since the start');
    assert.equal(entry('learner/st1').restored, true);
    assert.equal(state().teacherPages.ownerId, 'teacher-1');
    // And again: the mark is not part of what is kept.
    save('learner/st1', answers.learner(), NOW);
    await written();
    assert.ok(!disk.get(KEY)!.includes('restored'));
    await reboot();
    assert.deepEqual(inMemory(), ['learner/st1', 'overview/s1']);
  });

  await check('no learner\'s name is ever in the root blob; the answers have a key of their own', async () => {
    await keepTwo();
    save('learner/st1', answers.learner());
    await written();
    assert.ok(disk.get(KEY)!.includes('សុខា សំណាង 1'), 'the names are kept');
    const root = disk.get('persist:root')!;
    assert.ok(root.includes('teacher-1'), 'the root blob is written');
    for (const name of ['សុខា', 'Testa', 'testa.k', 'teacherPages']) {
      assert.ok(!root.includes(name), `${name} is not in the root blob`);
    }
    for (const [key, blob] of disk) {
      if (key !== KEY) assert.ok(!/សុខា|Testa|testa\.k/.test(blob), `no name under ${key}`);
    }
  });

  await check('signing out takes the key away, and so does another teacher signing in', async () => {
    await keepTwo();
    signOut();
    await written();
    assert.equal(disk.has(KEY), false);
    assert.ok(!/សុខា|Testa|testa\.k/.test(everything()));

    await keepTwo();
    signIn('teacher-2');
    await written();
    assert.equal(disk.has(KEY), false);
    assert.ok(!/សុខា|Testa|testa\.k/.test(everything()));
    assert.deepEqual(inMemory(), []);
    save('classes', answers.classes([['s9', 'Class 9', 1]]), Date.now(), 'teacher-2');
    await written();
    await reboot();
    assert.deepEqual(inMemory(), ['classes']);
    assert.equal(state().teacherPages.ownerId, 'teacher-2');
  });

  await check('the same teacher signing in again keeps them', async () => {
    await keepTwo();
    signIn('teacher-1');
    await written();
    assert.deepEqual(onDisk(), ['classes', 'overview/s1']);
  });

  await check('forgetting the last answer (a 404) takes the key away', async () => {
    await fresh();
    save('learner/st1', answers.learner());
    await written();
    assert.ok(disk.has(KEY));
    store.dispatch(Pages.forget({ ownerId: 'teacher-1', key: 'learner/st1' }));
    await written();
    assert.equal(disk.has(KEY), false);
  });

  await check('what was not asked for again in 14 days is dropped at the start, on the disk too', async () => {
    await fresh();
    save('learner/old', answers.learner(), NOW - 14 * DAY - 1);
    save('learner/new', answers.learner(), NOW - 14 * DAY + 60_000);
    save('classes', answers.classes(), NOW - 30 * DAY);
    await written();
    assert.equal(onDisk().length, 3);
    setClock(NOW);
    await reboot();
    await written();
    assert.deepEqual(inMemory(), ['learner/new']);
    assert.deepEqual(onDisk(), ['learner/new']);
    // Looking at it does not make it any newer.
    store.dispatch(Pages.touch({ ownerId: 'teacher-1', key: 'learner/new' }));
    await written();
    setClock(NOW + DAY);
    await reboot();
    await written();
    assert.deepEqual(inMemory(), []);
    assert.equal(disk.has(KEY), false);
  });

  await check('at most 20 answers reach the disk, the classes among them; the longest unused go first', async () => {
    await fresh();
    assert.equal(Kept.TEACHER_KEPT_MAX, 20);
    save('classes', answers.classes());
    for (let i = 0; i < 19; i += 1) save(`learner/${i}`, answers.learner());
    await written();
    assert.equal(onDisk().length, 20);
    store.dispatch(Pages.touch({ ownerId: 'teacher-1', key: 'learner/0' }));
    save('learner/19', answers.learner());
    await written();
    assert.equal(onDisk().length, 20);
    assert.ok(onDisk().includes('classes'), 'the list of classes stays, the oldest of all');
    assert.ok(onDisk().includes('learner/0'), 'a touched one stays');
    assert.ok(onDisk().includes('learner/19'));
    assert.ok(!onDisk().includes('learner/1'), 'the longest unused went');
    await reboot();
    assert.equal(inMemory().length, 20);
  });

  await check('at most 600 kB of answers in UTF-8, counted as Khmer is stored', async () => {
    await fresh();
    assert.equal(Kept.TEACHER_KEPT_MAX_BYTES, 600 * 1024);
    const one = overviewOf(400);
    const size = sizeOf(one);
    assert.ok(size > JSON.stringify(one).length * 1.1, 'Khmer takes more bytes than characters');
    const fit = Math.floor((600 * 1024 - sizeOf(answers.classes())) / size);
    assert.ok(fit >= 2 && fit < 10, `a few of these fill it (${fit})`);
    save('classes', answers.classes());
    for (let i = 0; i <= fit; i += 1) save(`overview/${i}`, overviewOf(400, `${i}`));
    await written();
    const kept = onDisk();
    assert.equal(kept.length, fit + 1, 'as many as fit, and the classes');
    assert.ok(kept.includes('classes'));
    assert.ok(!kept.includes('overview/0'), 'the oldest went');
    assert.ok(kept.includes(`overview/${fit}`));
    const bytes = Object.values(JSON.parse(JSON.parse(disk.get(KEY)!).entries)).reduce(
      (sum: number, e: any) => sum + sizeOf(e.data),
      0,
    ) as number;
    assert.ok(bytes <= 600 * 1024, `${bytes} bytes`);
    // What Android reads back under one key, with room to spare.
    assert.ok(utf8Bytes(disk.get(KEY)!) < 1024 * 1024);
    assert.equal(inMemory().length, fit + 2, 'the pages of this run have them all');
  });

  await check('an answer larger than the limit is used but not kept, and costs the others nothing', async () => {
    await keepTwo();
    save('learner/st1', answers.learner());
    save('overview/big', overviewOf(100, 'big'));
    await written();
    assert.ok(onDisk().includes('overview/big'));
    const huge = overviewOf(5000, 'big');
    assert.ok(sizeOf(huge) > 600 * 1024);
    save('overview/big', huge);
    await written();
    assert.equal(entry('overview/big').data.learners.length, 5000, 'the page has it');
    // Nor the copy that was there before it.
    assert.deepEqual(onDisk(), ['classes', 'learner/st1', 'overview/s1']);
    // Alone, it leaves no key at all.
    await fresh();
    save('overview/big', huge);
    await written();
    assert.equal(disk.has(KEY), false);
  });

  const blob = (entries: unknown, version: unknown = 1, ownerId: unknown = 'teacher-1') =>
    JSON.stringify({
      ownerId: JSON.stringify(ownerId),
      entries: JSON.stringify(entries),
      tick: '4',
      _persist: JSON.stringify({ version, rehydrated: true }),
    });
  const good = () => ({ data: answers.learner(), savedAt: Date.now(), used: 1, bytes: 500 });

  await check('a blob in the shape written here is read', async () => {
    await fresh();
    disk.set(KEY, blob({ 'learner/st1': good() }));
    await reboot();
    assert.deepEqual(inMemory(), ['learner/st1']);
    assert.equal(Kept.TEACHER_PAGES_VERSION, 1);
  });

  const UNUSABLE: Array<[string, () => string]> = [
    ['one cut short', () => blob({ 'learner/st1': good() }).slice(0, 80)],
    ['one that is not JSON', () => '<html>'],
    ['one that is a list', () => '[1,2]'],
    ['one with a value that is not JSON', () => JSON.stringify({ entries: '{', _persist: '{"version":1}' })],
    ['an older version', () => blob({ 'learner/st1': good() }, 0)],
    ['a newer version', () => blob({ 'learner/st1': good() }, 2)],
    ['one without a version', () => JSON.stringify({ ownerId: '"teacher-1"', entries: '{}', tick: '1' })],
    ['one without an owner', () => blob({ 'learner/st1': good() }, 1, null)],
    ['one whose entries are a list', () => blob([good()])],
    ['one whose answers miss a part', () => blob({ 'learner/st1': { ...good(), data: { asof: ASOF } } })],
    ['one whose entries miss their times', () => blob({ 'learner/st1': { data: answers.learner() } })],
    ['one whose entries are nothing', () => blob({ 'learner/st1': null })],
  ];
  for (const [name, bad] of UNUSABLE) {
    await check(`${name}: nothing is kept of it, and the teacher stays signed in`, async () => {
      await fresh();
      signIn('teacher-1');
      await written();
      disk.set(KEY, bad());
      await reboot();
      await written();
      assert.deepEqual(inMemory(), []);
      assert.equal(state().authentication.profile.schooluserid, 'teacher-1');
      assert.equal(disk.has(KEY), false, 'it is removed');
      save('classes', answers.classes());
      await written();
      assert.deepEqual(onDisk(), ['classes']);
    });
  }

  await check('one entry that cannot be used costs that one', async () => {
    await fresh();
    disk.set(KEY, blob({ 'learner/st1': good(), 'overview/s1': { ...good(), data: {} } }));
    await reboot();
    assert.deepEqual(inMemory(), ['learner/st1']);
  });

  await check('a start and a learner\'s session write nothing under this key', async () => {
    disk.clear();
    restart();
    signOut();
    await reboot();
    writes.length = 0;
    signIn('learner-1');
    await written();
    await reboot();
    await written();
    assert.ok(writes.includes('persist:root'), 'the store does write');
    assert.ok(!writes.includes(KEY));
    assert.equal(disk.has(KEY), false);
  });

  await check('a write that fails does not leave the answers written before it', async () => {
    await keepTwo();
    assert.ok(disk.has(KEY));
    const error = console.error;
    console.error = () => undefined;
    full.add(KEY);
    save('learner/st1', answers.learner());
    await written();
    console.error = error;
    assert.equal(disk.has(KEY), false);
  });

  await check('on the web they stay in the tab\'s own storage, which another tab does not have', async () => {
    const tab = new Map<string, string>();
    (globalThis as any).sessionStorage = {
      getItem: (k: string) => tab.get(k) ?? null,
      setItem: (k: string, v: string) => tab.set(k, v),
      removeItem: (k: string) => tab.delete(k),
    };
    const kept = Kept.tabStorage();
    await kept.setItem('k', 'v');
    assert.equal(tab.get('k'), 'v');
    assert.equal(await kept.getItem('k'), 'v');
    await kept.removeItem('k');
    assert.equal(tab.size, 0);
    assert.equal(await kept.getItem('k'), null);
    // A browser that allows no storage at all: nothing is kept, nothing breaks.
    Object.defineProperty(globalThis, 'sessionStorage', {
      configurable: true,
      get: () => {
        throw new Error('SecurityError');
      },
    });
    assert.equal(await kept.getItem('k'), null);
    delete (globalThis as any).sessionStorage;
    await kept.setItem('k', 'v');
    await kept.removeItem('k');
  });

  await check('where the answers go can be given apart from the rest', async () => {
    const { configureStore } = require('@reduxjs/toolkit');
    const { persistStore } = require('redux-persist');
    const { buildRootReducer } = require('../../../redux/rootPersist');
    const memory = (map: Map<string, string>) => ({
      getItem: async (k: string) => map.get(k) ?? null,
      setItem: async (k: string, v: string) => void map.set(k, v),
      removeItem: async (k: string) => void map.delete(k),
    });
    const device = new Map<string, string>();
    const tab = new Map<string, string>();
    const own = configureStore({
      reducer: buildRootReducer(memory(device), [], memory(tab)),
      middleware: (get: any) => get({ serializableCheck: false }),
    });
    const persistor = persistStore(own);
    await written();
    own.dispatch(Pages.save({ ownerId: 't', key: 'classes', data: answers.classes(), savedAt: 1 }));
    await persistor.flush();
    await written();
    assert.deepEqual([...tab.keys()], [KEY]);
    assert.ok(!device.has(KEY));
  });

  // ---- a page after a new start ------------------------------------------------
  const PATH = 'teacher/classes/s1/overview';
  const useOverview = () => useTeacherPage('overview/s1', () => api.fetchTeacherOverview('s1'));

  /** An answer saved when the device's clock showed `then`, read at `now`. */
  async function restarted(then: number, now: number) {
    await fresh();
    setClock(then);
    serve(PATH, ok(answers.overview('s1')));
    mount(useOverview);
    await settle();
    await written();
    await reboot();
    setClock(now);
    server.requests = [];
  }

  await check('what was kept is there at the first draw and asked for however new, with nothing to note while it may be answered', async () => {
    await restarted(NOW, NOW + 1000);
    server.hold = true;
    const page = mount(useOverview);
    assert.equal(page.seen[0].data.class.standardid, 's1');
    await settle();
    assert.equal(server.requests.length, 1, 'asked although it is a second old');
    assert.equal(page.now.refreshing, true);
    await release();
    assert.equal(entry('overview/s1').restored, undefined);
    assert.ok(page.seen.every(answer => answer.stale === false), 'no note in any frame');
  });

  await check('started without a connection it is noted from the first draw, and Retry brings the new one', async () => {
    await restarted(NOW, NOW + 3 * DAY);
    world.offline = true;
    serve(PATH, { network: true });
    const page = mount(useOverview);
    assert.equal(page.seen[0].stale, true);
    await settle();
    assert.equal(page.now.data.class.standardid, 's1');
    assert.equal(page.now.stale, true);
    assert.equal(page.now.unavailable, null);
    assert.equal(page.now.data.asof, ASOF);
    world.offline = false;
    serve(PATH, ok(answers.overview('s1')));
    const { act } = require('./support/teacherWorld');
    await act(() => page.now.refresh());
    assert.equal(page.now.stale, false);
  });

  await check('a connection that is there but does not answer: noted after the failure', async () => {
    await restarted(NOW, NOW + 3 * DAY);
    serve(PATH, { network: true });
    server.hold = true;
    const page = mount(useOverview);
    await settle();
    assert.equal(page.now.stale, false);
    await release();
    assert.equal(page.now.stale, true);
    assert.equal(page.now.data.class.standardid, 's1');
  });

  await check('the connection lost while it is asked for: noted then', async () => {
    await restarted(NOW, NOW + 1000);
    server.hold = true;
    const page = mount(useOverview);
    await settle();
    assert.equal(page.now.stale, false);
    world.offline = true;
    page.rerender();
    assert.equal(page.now.stale, true);
  });

  await check('the connection lost after an answer: nothing to note', async () => {
    await restarted(NOW, NOW + 1000);
    const page = mount(useOverview);
    await settle();
    world.offline = true;
    page.rerender();
    assert.equal(page.now.data.class.standardid, 's1');
    assert.equal(page.now.stale, false);
  });

  const CLOCKS: Array<[string, number, number]> = [
    ['three days later', NOW + 3 * DAY, NOW + 3 * DAY],
    ['on a clock set back a month since', NOW - 30 * DAY, NOW],
    ['on a clock that was and is a day behind', NOW - DAY + 3600_000, NOW + 3600_000],
  ];
  for (const [name, device, expected] of CLOCKS) {
    await check(`${name}, now is the server's time and what has passed, never before the answer`, async () => {
      const then = name.includes('behind') ? NOW - DAY : NOW;
      await restarted(then, device);
      serve(PATH, { network: true });
      const page = mount(useOverview);
      await settle();
      assert.equal(page.now.now.getTime(), expected);
      assert.equal(clock.at, device);
    });
  }
});
