/**
 * Keeping a quiz's or practice's pictures on the device with its questions
 * (services/questionPictures.ts).
 *
 * Proves: which row fields hold a picture for each question type (the
 * question's own file, the heading's, an option's, a matching partner's, each
 * also under questionobject) and that audio, video and absent files are left
 * alone; the URLs are the ones the screens load from (the real
 * getRemoteResourceUrl, with a native build that reads local files giving
 * none); the prefetch asks for exactly those URLs, once each per session, with
 * a failure forgotten so it is tried again, never throwing; and prefetchQuiz
 * prefetches after it caches (a practice and a quiz alike), and not when
 * nothing is cached.
 *
 * Plain script run by `tsx` (package.json `test:offlinepictures`). Exits
 * non-zero on the first failed check.
 */
import Module from 'node:module';
import assert from 'node:assert/strict';

// react-native itself cannot load under node; the URL helper only needs Platform.
const rn = { Platform: { OS: 'android' } };
// useResource (what the screens load pictures from) reads the local folder from the store.
const stores: Record<string, unknown> = {
  'react-redux': { __esModule: true, useSelector: (select: (s: unknown) => unknown) => select({}) },
  '@/redux/slices': { __esModule: true, getResourcePath: () => '/local/' },
};
const anyModule = Module as any;
const load = anyModule._load;
anyModule._load = function (request: string, ...rest: unknown[]) {
  if (request === 'react-native') return rn;
  if (request in stores) return stores[request];
  return load.call(this, request, ...rest);
};

const pictures = require('../questionPictures');
const { prefetchQuiz } = require('../quizFetch');

process.on('unhandledRejection', e => {
  console.error('UNHANDLED REJECTION', e);
  process.exit(1);
});

// A prefetch that never settles must fail the run, not end it quietly (node
// exits 0 when nothing is left to run).
let running = '(none yet)';
setTimeout(() => {
  console.error(`TIMEOUT: a check never settled: ${running}`);
  process.exit(1);
}, 60000);

let passed = 0;
async function check(name: string, fn: () => void | Promise<void>) {
  running = name;
  try {
    await fn();
    passed += 1;
    console.log(`ok  ${name}`);
  } catch (e) {
    console.error(`FAIL ${name}`);
    throw e;
  }
}

const IMG = (filename: string) => ({ filename, filetype: 6, fileext: 'png' });
const AUDIO = (filename: string) => ({ filename, filetype: 1, fileext: 'mp3' });
const VIDEO = (filename: string) => ({ filename, filetype: 2, fileext: 'mp4' });
const row = (question: unknown) => ({ question });
const opt = (id: string, file: unknown, associate?: unknown) => ({
  questionoptionid: id,
  questionoptiontext: 'ឆ្មា',
  questionoptionfile: file,
  questionassociate: associate,
});

// One of each question type that carries pictures.
const questionPicture = row({
  questionfile: IMG('stem.png'),
  questionoptions: [opt('a', null)],
  questionobject: { questionfile: IMG('stem.png'), questionoptions: [opt('a', null)] },
});
const imageChoice = row({
  questionoptions: [opt('a', IMG('cat.png')), opt('b', IMG('dog.png')), opt('c', AUDIO('cat.mp3'))],
  questionobject: { questionoptions: [opt('a', IMG('cat.png')), opt('b', IMG('dog.png')), opt('c', AUDIO('cat.mp3'))] },
});
const imageOrdering = row({
  questionoptions: [opt('1', IMG('step1.jpg')), opt('2', IMG('step2.jpg'))],
});
const matching = row({
  questionoptions: [opt('m1', AUDIO('m1.mp3'), { questionassociatefile: IMG('pair1.png') }), opt('m2', IMG('m2.png'), { questionassociatefile: IMG('pair2.png') })],
});
const headingFile = row({
  questionheading: { headingtext: 'Heading', headingfile: IMG('heading.png') },
  questionobject: { questionheading: { headingfile: AUDIO('heading.mp3') } },
});
const noPicture = row({
  questionheading: { headingfile: AUDIO('h.mp3') },
  questionfile: VIDEO('clip.mp4'),
  questionoptions: [opt('a', AUDIO('a.mp3')), opt('b', null), opt('c', undefined)],
});

async function main() {
  await check('a question\'s own picture', () => {
    assert.deepEqual(pictures.pictureNamesOf([questionPicture]), ['stem.png']);
  });
  await check('image choice: each option picture, not the audio option', () => {
    assert.deepEqual(pictures.pictureNamesOf([imageChoice]).sort(), ['cat.png', 'dog.png']);
  });
  await check('image ordering: each picture', () => {
    assert.deepEqual(pictures.pictureNamesOf([imageOrdering]).sort(), ['step1.jpg', 'step2.jpg']);
  });
  await check('matching: the option picture and the partner picture, not the audio', () => {
    assert.deepEqual(pictures.pictureNamesOf([matching]).sort(), ['m2.png', 'pair1.png', 'pair2.png']);
  });
  await check('a heading picture is taken, a heading clip is not', () => {
    assert.deepEqual(pictures.pictureNamesOf([headingFile]), ['heading.png']);
  });
  await check('audio, video, empty and missing files give nothing', () => {
    assert.deepEqual(pictures.pictureNamesOf([noPicture, row(null), row(undefined), {}, row({})]), []);
    assert.deepEqual(pictures.pictureNamesOf([]), []);
  });
  await check('a file with no usable type counts as a picture only by its name', () => {
    const r = row({ questionoptions: [opt('a', { filename: 'x.PNG' }), opt('b', { filename: 'x.mp3' }), opt('c', { filename: 'x', filetype: 0 })] });
    assert.deepEqual(pictures.pictureNamesOf([r]), ['x.PNG']);
  });
  await check('a typed non-picture file is never a picture, whatever its name', () => {
    const r = row({ questionoptions: [opt('a', { filename: 'odd.png', filetype: 1 }), opt('b', { filename: 'odd2.jpg', filetype: 2 })] });
    assert.deepEqual(pictures.pictureNamesOf([r]), []);
  });
  await check('many rows: each picture once', () => {
    const names = pictures.pictureNamesOf([imageChoice, imageChoice, questionPicture, questionPicture]).sort();
    assert.deepEqual(names, ['cat.png', 'dog.png', 'stem.png']);
  });

  await check('URLs are the ones the screens load from (remote build)', () => {
    process.env.EXPO_PUBLIC_RESOURCE_URL = 'https://media.example.test';
    process.env.EXPO_PUBLIC_RESOURCE_PATH = 'files';
    process.env.EXPO_PUBLIC_ACCESS_TYPE = 'online';
    assert.deepEqual(pictures.pictureUrlsOf([imageChoice]).sort(), [
      'https://media.example.test/files/cat.png',
      'https://media.example.test/files/dog.png',
    ]);
  });
  await check('the prefetch URL is exactly the URL the screens load the picture from (useResource)', async () => {
    const React = require('react');
    const TestRenderer = require('react-test-renderer');
    const useResource = require('../hooks/useResource').default;
    const seen: Record<string, string> = {};
    const Probe = ({ name }: { name: string }) => {
      seen[name] = useResource({ name }, [name]);
      return null;
    };
    const names = pictures.pictureNamesOf([imageChoice, matching]);
    assert.ok(names.length > 0);
    TestRenderer.act(() => {
      TestRenderer.create(React.createElement(React.Fragment, null, ...names.map((n: string) => React.createElement(Probe, { key: n, name: n }))));
    });
    const urls = pictures.pictureUrlsOf([imageChoice, matching]);
    assert.deepEqual(urls.sort(), names.map((n: string) => seen[n]).sort());
  });
  await check('a build that reads local files has no URL to prefetch', () => {
    process.env.EXPO_PUBLIC_ACCESS_TYPE = 'offline';
    assert.deepEqual(pictures.pictureUrlsOf([imageChoice]), []);
    process.env.EXPO_PUBLIC_ACCESS_TYPE = 'online';
  });

  const asked: string[][] = [];
  let outcome: 'ok' | 'false' | 'throw' | 'reject' = 'ok';
  let failing: (url: string) => boolean = () => false;
  let settled = true;
  pictures.pictureDeps.afterInteractions = async () => {
    await new Promise(r => setTimeout(r, 0));
    settled = true;
  };
  pictures.pictureDeps.prefetch = async (urls: string[]) => {
    asked.push(urls);
    assert.ok(settled, 'the screen had settled before any picture was asked for');
    if (failing(urls[0])) return false;
    if (outcome === 'throw') throw new Error('x');
    if (outcome === 'reject') return Promise.reject(new Error('x'));
    return outcome === 'ok';
  };
  const fresh = () => {
    asked.length = 0;
    outcome = 'ok';
    failing = () => false;
    settled = false;
    pictures.resetPictureMemo();
  };
  const flat = () => asked.flat();

  await check('the prefetch asks for exactly the pictures\' URLs', async () => {
    fresh();
    await pictures.prefetchQuestionPictures([imageChoice, matching]);
    assert.deepEqual(asked.map(a => a.length), [1, 1, 1, 1, 1], 'each picture on its own');
    assert.deepEqual(
      flat().sort(),
      ['cat.png', 'dog.png', 'm2.png', 'pair1.png', 'pair2.png'].map(n => `https://media.example.test/files/${n}`),
    );
  });
  await check('a picture already asked for this session is not asked for again', async () => {
    fresh();
    await pictures.prefetchQuestionPictures([imageChoice]);
    await pictures.prefetchQuestionPictures([imageChoice]);
    await pictures.prefetchQuestionPictures([imageChoice, questionPicture]);
    assert.equal(asked.length, 3);
    assert.deepEqual(asked[2], ['https://media.example.test/files/stem.png'], 'only the new one');
  });
  await check('rows with no picture ask for nothing', async () => {
    fresh();
    await pictures.prefetchQuestionPictures([noPicture]);
    assert.equal(asked.length, 0);
  });
  for (const how of ['throw', 'reject'] as const) {
    await check(`a prefetch that ${how}s is silent`, async () => {
      fresh();
      outcome = how;
      await pictures.prefetchQuestionPictures([imageChoice]);
      assert.equal(asked.length, 2);
    });
  }
  await check('a failed prefetch is forgotten, so the next visit tries again (and nothing retries by itself)', async () => {
    fresh();
    outcome = 'false';
    await pictures.prefetchQuestionPictures([imageChoice]);
    assert.equal(asked.length, 2, 'no retry on its own');
    outcome = 'ok';
    await pictures.prefetchQuestionPictures([imageChoice]);
    assert.equal(asked.length, 4, 'asked again next time');
  });
  for (const how of ['throw', 'reject'] as const) {
    await check(`a picture whose prefetch ${how}s is forgotten, so the next visit asks again`, async () => {
      fresh();
      outcome = how;
      await pictures.prefetchQuestionPictures([imageChoice]);
      outcome = 'ok';
      await pictures.prefetchQuestionPictures([imageChoice]);
      assert.equal(asked.length, 4);
    });
  }
  await check('only the pictures that failed are asked for again', async () => {
    fresh();
    failing = u => u.endsWith('dog.png');
    await pictures.prefetchQuestionPictures([imageChoice]);
    assert.equal(asked.length, 2);
    failing = () => false;
    await pictures.prefetchQuestionPictures([imageChoice]);
    assert.deepEqual(asked.slice(2), [['https://media.example.test/files/dog.png']], 'just the one that failed');
  });
  await check('nothing is asked for until the screen has settled', async () => {
    fresh();
    let release!: () => void;
    pictures.pictureDeps.afterInteractions = () =>
      new Promise<void>(r => {
        release = () => {
          settled = true;
          r();
        };
      });
    const run = pictures.prefetchQuestionPictures([imageChoice]);
    await new Promise(r => setTimeout(r, 5));
    assert.equal(asked.length, 0, 'still waiting for the screen');
    release();
    await run;
    assert.equal(asked.length, 2);
    pictures.pictureDeps.afterInteractions = async () => {
      await new Promise(r => setTimeout(r, 0));
      settled = true;
    };
  });

  await check('a screen that never settles: the pictures are asked for after the wait, not left until a relaunch', async () => {
    fresh();
    const wait = pictures.pictureTiming.interactionWaitMs;
    assert.equal(wait, 2000, 'about 2 s by default');
    pictures.pictureTiming.interactionWaitMs = 30;
    pictures.pictureDeps.afterInteractions = () => new Promise<void>(() => undefined); // never resolves
    const started = Date.now();
    const run = pictures.prefetchQuestionPictures([imageChoice]);
    await new Promise(r => setTimeout(r, 5));
    assert.equal(asked.length, 0, 'not before the wait is up');
    settled = true;
    await run;
    assert.equal(asked.length, 2, 'asked for both pictures');
    assert.ok(Date.now() - started >= 25, 'only after the wait');
    // A later visit does not ask again: they were asked for this time.
    await pictures.prefetchQuestionPictures([imageChoice]);
    assert.equal(asked.length, 2);
    pictures.pictureTiming.interactionWaitMs = wait;
    pictures.pictureDeps.afterInteractions = async () => {
      await new Promise(r => setTimeout(r, 0));
      settled = true;
    };
  });
  await check('a screen that settles first does not wait out the timer', async () => {
    fresh();
    pictures.pictureTiming.interactionWaitMs = 5000;
    const started = Date.now();
    await pictures.prefetchQuestionPictures([imageChoice]);
    assert.ok(Date.now() - started < 1000, 'returned long before 5 s');
    assert.equal(asked.length, 2);
    pictures.pictureTiming.interactionWaitMs = 2000;
  });

  const dropped: unknown[] = [];
  const wrote: unknown[] = [];
  const store = { cache: (...a: unknown[]) => wrote.push(a), drop: (...a: unknown[]) => dropped.push(a) };
  const apiWith = (rows: unknown[]) => ({
    fetchPractice: async () => ({ data: { data: rows } }),
    fetchQuiz: async () => ({ data: { data: rows } }),
    fetchLevelQuiz: async () => ({ data: { data: { levelquizquestions: rows } } }),
  });
  for (const kind of ['practice', 'lesson', 'level'] as const) {
    await check(`prefetchQuiz (${kind}): caches the questions, then asks for their pictures`, async () => {
      fresh();
      wrote.length = 0;
      await prefetchQuiz(apiWith([imageChoice]), store, kind, 'X');
      assert.equal(wrote.length, 1);
      await new Promise(r => setTimeout(r, 20));
      assert.equal(asked.length, 2);
    });
  }
  await check('prefetchQuiz: nothing cached (no questions, or a failure) asks for no pictures', async () => {
    fresh();
    await prefetchQuiz(apiWith([]), store, 'practice', 'X');
    await prefetchQuiz({ ...apiWith([]), fetchPractice: async () => { throw Object.assign(new Error('x'), { problem: 'NETWORK_ERROR' }); } }, store, 'practice', 'Y');
    await new Promise(r => setTimeout(r, 0));
    assert.equal(asked.length, 0);
  });

  console.log(`\nquestionPictures: ${passed} checks passed`);
  process.exit(0);
}
main().catch(e => {
  console.error(e);
  process.exit(1);
});
