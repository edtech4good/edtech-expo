/**
 * Keeping a quiz's or practice's pictures on the device, next to its
 * questions, so they still draw offline. Only the pictures: audio and video
 * are not fetched here.
 *
 * A picture's name sits in a `{ filename, filetype }` object. For every
 * question type the places are the same (read off the renderers):
 *   question.questionfile                       the question's picture
 *   question.questionheading.headingfile        the heading's file
 *   question.questionoptions[].questionoptionfile                       an option's picture
 *   question.questionoptions[].questionassociate.questionassociatefile  a matching partner
 * each also under `question.questionobject` (the same content, copied).
 * Each is resolved through the same URL helper the screens use
 * (getRemoteResourceUrl, loaded on use: it needs react-native), so a build that reads local files (no remote URL)
 * prefetches nothing.
 */

type FileLike = { filename?: unknown; filetype?: unknown; fileext?: unknown } | null | undefined;

const FILETYPE_IMAGE = 6;
const IMAGE_EXT = /\.(png|jpe?g|gif|webp|bmp|svg)$/i;

/** A picture: filetype 6, or (no usable type) a name that ends like a picture. */
export function isPictureFile(file: FileLike): file is { filename: string } {
  if (!file || typeof file.filename !== 'string' || file.filename === '') return false;
  const type = file.filetype;
  if (type === FILETYPE_IMAGE) return true;
  // Any other known type (audio 1, video 2, ...) is not a picture whatever its name.
  if (typeof type === 'number' && type !== 0) return false;
  return IMAGE_EXT.test(file.filename);
}

function filesOfQuestion(question: any): FileLike[] {
  if (!question || typeof question !== 'object') return [];
  const out: FileLike[] = [];
  for (const q of [question, question.questionobject]) {
    if (!q || typeof q !== 'object') continue;
    out.push(q.questionfile, q.questionheading?.headingfile);
    for (const option of Array.isArray(q.questionoptions) ? q.questionoptions : []) {
      out.push(option?.questionoptionfile, option?.questionassociate?.questionassociatefile);
    }
  }
  return out;
}

/** Every picture file name in the rows, once each. Rows are the quiz or practice rows as sent. */
export function pictureNamesOf(rows: ReadonlyArray<{ question?: unknown }>): string[] {
  const names = new Set<string>();
  for (const row of rows ?? []) {
    for (const file of filesOfQuestion(row?.question)) {
      if (isPictureFile(file)) names.add(file.filename);
    }
  }
  return [...names];
}

/** The URLs the screens would load those pictures from. Empty when the build reads local files. */
export function pictureUrlsOf(rows: ReadonlyArray<{ question?: unknown }>): string[] {
  const names = pictureNamesOf(rows);
  if (names.length === 0) return [];
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { getRemoteResourceUrl } = require('@/utils/remoteResource');
  const urls: string[] = [];
  for (const name of names) {
    const url: string | null = getRemoteResourceUrl(name);
    if (url) urls.push(url);
  }
  return urls;
}

/**
 * The prefetch itself, replaceable by a test. `memory-disk` writes the disk
 * cache the pictures are read from (`cachePolicy="disk"` on OptionImage).
 * The native module is loaded on first use.
 */
export const pictureDeps = {
  prefetch: (urls: string[]): Promise<boolean> =>
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    require('expo-image').Image.prefetch(urls, 'memory-disk'),
  /** Resolves once the screen the learner just opened has settled. */
  afterInteractions: (): Promise<void> =>
    new Promise(resolve => {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      require('react-native').InteractionManager.runAfterInteractions(() => resolve());
    }),
};

/**
 * How long the prefetch waits for the screen to settle before asking anyway.
 * An interaction handle that never clears (an animation left running) would
 * otherwise keep the pictures from ever being asked for, and their URLs are
 * already marked done, so they would stay un-fetched until a relaunch. A plain
 * object so a test can shorten it.
 */
export const pictureTiming = { interactionWaitMs: 2000 };

/** Settles when the screen has, or after `interactionWaitMs`, whichever is first. */
async function settledOrTimedOut(): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const gaveUp = new Promise<void>(resolve => {
    timer = setTimeout(resolve, pictureTiming.interactionWaitMs);
  });
  try {
    await Promise.race([pictureDeps.afterInteractions(), gaveUp]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// URLs already fetched this session, so each online focus does not re-ask for
// the same pictures. A failed one is forgotten and tried again next time.
const done = new Set<string>();
export const resetPictureMemo = () => done.clear();

/**
 * Quietly keeps the rows' pictures on the device. Waits until the screen has
 * settled (so it never competes with what the learner just opened), then asks
 * for each picture on its own, so a failure forgets only that URL and the next
 * visit asks again for just those. Never throws, never retries.
 */
export async function prefetchQuestionPictures(
  rows: ReadonlyArray<{ question?: unknown }>,
): Promise<void> {
  try {
    const urls = pictureUrlsOf(rows).filter(u => !done.has(u));
    if (urls.length === 0) return;
    urls.forEach(u => done.add(u));
    await settledOrTimedOut();
    await Promise.all(
      urls.map(url =>
        Promise.resolve()
          .then(() => pictureDeps.prefetch([url]))
          .then(
            ok => {
              if (ok === false) done.delete(url);
            },
            () => {
              done.delete(url);
            },
          ),
      ),
    );
  } catch {
    // Silent: this runs in the background with nothing to show.
  }
}
