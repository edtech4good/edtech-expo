/**
 * The six teacher requests on the real Api class: the addresses, ids encoded,
 * the lists' timeout, and the content language written onto the rows that
 * carry translations.
 */
import assert from 'node:assert/strict';
import { check, main } from './support/checks';

(globalThis as any).__DEV__ = false;
process.env.EXPO_PUBLIC_BASE_URL = 'http://student.test';
process.env.EXPO_PUBLIC_SYNC_URL = 'http://central.test';

const Api = require('../../../services/api/Api').default;

interface Wire {
  url: string;
  method: string;
  timeout?: number;
  translations?: string;
}

async function wireOf(call: (api: any) => Promise<any>, body: unknown = { data: {} }) {
  const api = new Api();
  let seen: Wire | undefined;
  api.apiSauceInstance.axiosInstance.defaults.adapter = async (config: any) => {
    const headers = typeof config.headers?.toJSON === 'function' ? config.headers.toJSON() : config.headers;
    const header = Object.keys(headers).find(k => k.toLowerCase() === 'x-content-translations');
    seen = {
      url: String(config.url),
      method: String(config.method).toLowerCase(),
      timeout: config.timeout,
      translations: header ? String(headers[header]) : undefined,
    };
    return { data: JSON.parse(JSON.stringify(body)), status: 200, statusText: 'OK', headers: {}, config };
  };
  const response = await call(api);
  assert.ok(seen, 'a request was made');
  return { wire: seen as Wire, response };
}

const ROUTES: Array<[string, (api: any) => Promise<any>, string]> = [
  ['classes', a => a.fetchTeacherClasses(), 'teacher/classes'],
  ['overview', a => a.fetchTeacherOverview('s1'), 'teacher/classes/s1/overview'],
  ['learner', a => a.fetchTeacherLearner('st1'), 'teacher/learners/st1'],
  ['module', a => a.fetchTeacherModule('s1', 'lv1'), 'teacher/classes/s1/modules/lv1'],
  ['lesson', a => a.fetchTeacherLesson('s1', 'ls1'), 'teacher/classes/s1/lessons/ls1'],
  ['module quiz', a => a.fetchTeacherModuleQuiz('s1', 'lv1'), 'teacher/classes/s1/modules/lv1/quiz'],
];

main(async () => {
  for (const [name, call, url] of ROUTES) {
    await check(`${name}: GET ${url}, the lists' timeout, translations asked for`, async () => {
      const { wire } = await wireOf(call);
      assert.equal(wire.method, 'get');
      assert.equal(wire.url, url);
      assert.equal(wire.timeout, 15000);
      assert.equal(wire.translations, '1');
    });
  }

  await check('an id with a slash, a space or a question mark stays one part of the address', async () => {
    const odd = 'a/b c?d';
    const enc = 'a%2Fb%20c%3Fd';
    const cases: Array<[(api: any) => Promise<any>, string]> = [
      [a => a.fetchTeacherOverview(odd), `teacher/classes/${enc}/overview`],
      [a => a.fetchTeacherLearner(odd), `teacher/learners/${enc}`],
      [a => a.fetchTeacherModule(odd, odd), `teacher/classes/${enc}/modules/${enc}`],
      [a => a.fetchTeacherLesson(odd, odd), `teacher/classes/${enc}/lessons/${enc}`],
      [a => a.fetchTeacherModuleQuiz(odd, odd), `teacher/classes/${enc}/modules/${enc}/quiz`],
    ];
    for (const [call, url] of cases) assert.equal((await wireOf(call)).wire.url, url);
  });

  await check('rows with translations are stamped with the content language, nested ones too', async () => {
    const body = {
      contentlanguage: 'en',
      error: false,
      data: {
        lessons: [{ lessonid: 'l', translations: { km: { lessonname: 'មេរៀន' } } }],
        level: { levelid: 'v', translations: {}, grade: { gradeid: 'g', translations: {} } },
        learners: [{ studentid: 'st1' }],
      },
    };
    for (const [, call] of ROUTES) {
      const { response } = await wireOf(call, body);
      const data = response.data.data;
      assert.equal(data.lessons[0].contentlanguage, 'en');
      assert.equal(data.level.contentlanguage, 'en');
      assert.equal(data.level.grade.contentlanguage, 'en');
      assert.equal(data.learners[0].contentlanguage, undefined);
    }
  });
});
