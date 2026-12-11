import { isNetworkProblem } from './networkProblem';
import {
  BaselineCurriculumPayload,
  CourseIndexResponse,
  CourseResponse,
  CurriculumResponse,
  ProgressSummaryResponse,
  AwardsOverviewResponse,
  CertificatesOverviewResponse,
  BrandingResponse,
  EdtechLoginPayload,
  EdtechLoginResponse,
  LessonActivityProgressResponse,
  LessonLearningResponse,
  LessonListResponse,
  LessonPracticeResponse,
  LessonQuizResponse,
  LessonResponse,
  LevelIndexResponse,
  LevelQuizResponse,
  LevelQuizResult,
  LevelResponse,
  LevelStepsResponse,
  LibraryResponse,
  LmsLoginPayload,
  PracticeResult,
  QuizResult,
  StandardResponse,
  SubjectResponse,
  TeacherProfileResponse,
  TeacherStudentProgressPayload,
  TeacherStudentProgressResponse,
  UnitResponse,
  VideoProgressPayload,
} from '@/models';
import apisauce, {
  ApiResponse,
  ApisauceInstance,
  HEADERS,
  AsyncRequestTransform,
  AsyncResponseTransform,
} from 'apisauce';
import _ from 'lodash';
import {
  LEARNING_ITEM_TYPES_HEADER,
  SUPPORTED_LEARNING_ITEM_TYPES_HEADER_VALUE,
} from '@/constants/LearningItems';
import {
  CONTENT_TRANSLATIONS_HEADER,
  CONTENT_TRANSLATIONS_HEADER_VALUE,
} from '@/constants/ContentTranslations';
import { stampContentLanguage } from '@/transforms/ContentLanguage';

// Header names are case-insensitive over HTTP, but plain-object keys aren't
// — apisauce/axios store whatever casing setHeaders() was called with
// (lowercase 'authorization' here), so a fixed-case replacement key would
// leave the real one (and the bearer token) sitting in the spread. Redact
// by matching case-insensitively instead.
function redactAuthHeader(headers: Record<string, any> | undefined) {
  const redacted = { ...headers };
  Object.keys(redacted).forEach(key => {
    if (key.toLowerCase() === 'authorization') {
      redacted[key] = '[redacted]';
    }
  });
  return redacted;
}

const requestTransform: AsyncRequestTransform = async request => {
  if (
    request.url?.includes('log/import') ||
    request.url?.includes('import/master')
  )
    request.headers = {
      ...request.headers,
      'Content-Type': 'multipart/form-data',
    };
  else
    request.headers = {
      ...request.headers,
      'Content-Type': 'application/json',
    };

  // Dev-only diagnostics. Even in dev, never log the Authorization header —
  // it carries the bearer token.
  if (__DEV__) {
    const requestPayload = {
      baseURL: request.baseURL,
      url: request.url,
      payload: request.data,
      params: request.params,
      header: redactAuthHeader(request.headers),
    };
    console.log(
      `%cMaking API Request ${request.url}`,
      'color: yellow;font-weight: bold;',
    );
    console.log('Request: ', requestPayload);
  }
};

function resolveExpoPublicUrl(
  value: string | undefined,
  envName: string,
  devFallback: string,
): string {
  const trimmed = value?.trim();
  if (trimmed) return trimmed;
  if (__DEV__) {
    // eslint-disable-next-line no-console
    console.warn(
      `[Api] ${envName} is empty — using ${devFallback}. Set it in edtech-expo/.env and restart Expo (npx expo start -c).`,
    );
    return devFallback;
  }
  return '';
}

const responseTransform: AsyncResponseTransform = async response => {
  const requestResponse = {
    Status: response.status,
    Message: _.get(response, 'data.message', ''),
    Data: _.get(response, 'data.data', response.data),
    Header: _.get(response, 'headers', {}),
    Url: `${response.config?.baseURL}${response.config?.url}`,
  };

  // Dev-only diagnostics. Never spread `response` or `response.originalError`
  // whole — apisauce's `originalError` is the underlying AxiosError, which
  // carries its own `.config.headers` (the same Authorization header used
  // for the request, unredacted) at a depth `console.log`'s object inspector
  // happily expands. Log an explicit, reduced object instead.
  if (__DEV__) {
    const loggedResponse = {
      ok: response.ok,
      status: response.status,
      problem: response.problem,
      message: response.originalError?.message,
      url: `${response.config?.baseURL ?? ''}${response.config?.url ?? ''}`,
      data: response.data,
      headers: redactAuthHeader(response.config?.headers),
    };
    console.log(
      `%cResponse from ${response.config?.url}`,
      'color: lightgreen;font-weight: bold;',
    );
    console.log('Response: ', loggedResponse);
  }

  // A refused token (401) is handled one level up, in Api's own response
  // transform (Api.notifyUnauthorized), which knows the session.
  if (!response.ok) {
    const base = response.config?.baseURL ?? '';
    const path = response.config?.url ?? '';
    const fullUrl = `${base}${path}`;
    const problem = response.problem;
    if (isNetworkProblem(problem)) {
      // The setup hints are for developers only. Screens that show this to
      // a learner should classify on `.problem` and show their own
      // localized copy (see LoginScreen's loginErrorMessageKey).
      const err = new Error(
        __DEV__
          ? `Cannot reach API at ${fullUrl || '(missing EXPO_PUBLIC_BASE_URL)'}. ` +
              'Is edtech-lms-rpi-api running on that host/port (Lane C: http://127.0.0.1:3001)? ' +
              'After changing .env, restart Metro with npx expo start -c. ' +
              'On a phone or some emulators, use your computer LAN IP instead of localhost.'
          : 'Cannot reach the server.',
      );
      (err as any).status = response.status;
      (err as any).problem = response.problem;
      throw err;
    }
    const fromAxios = (response.originalError as Error | undefined)?.message;
    const fromBody = _.get(response.data, 'message');
    // No English fallback here for 429 (or anything else) — apisauce's
    // axios message ("Request failed with status code 429") would always
    // win over it anyway, and it can't be localized from this layer.
    // Callers that need a friendly, localized message classify on
    // `status`/`code`/`errormessage` below instead (see LoginScreen's 429
    // handling and useAuth's errorStatus/errorCode/errorMessage).
    const msg = fromAxios || fromBody || problem || 'Request failed';
    const err = new Error(typeof msg === 'string' ? msg : JSON.stringify(msg));
    (err as any).status = response.status;
    (err as any).problem = response.problem;
    // The APIs' error body is { error, errormessage, data } (their
    // GlobalExceptionFilter); `msg` above is almost always axios' generic
    // "Request failed with status code N". edtech-lms-rpi-api#75 (merged)
    // adds `code` alongside it; an older student API build that hasn't
    // picked up #75 yet (e.g. a classroom Pi) may still omit `code` and
    // rely on `errormessage` text alone. Attach both, when present, so
    // callers can classify without re-parsing the stringified error:
    // - `code` / `errormessage`: login's wrong-credentials rule (LoginScreen)
    // - `serverMessage`: logged when the offline queue skips a poison item
    (err as any).code = _.get(response.data, 'code');
    (err as any).errormessage = _.get(response.data, 'errormessage');
    const serverMessage = _.get(response.data, 'errormessage');
    if (typeof serverMessage === 'string') {
      (err as any).serverMessage = serverMessage;
    }
    throw err;
  }

  // Bilingual content: a response that carries translations also names the
  // organisation's base language at its root. Stamp it onto the rows so the
  // base text of each row knows its own language wherever the row travels
  // (the persisted caches, a selection) -- see transforms/ContentLanguage.
  stampContentLanguage(response.data);
};

// Reads one header out of whatever shape axios hands back (a plain object or
// AxiosHeaders), ignoring the casing it was set with.
function readHeader(
  headers: Record<string, any> | undefined,
  name: string,
): string | undefined {
  if (!headers) return undefined;
  const flat: Record<string, any> =
    typeof headers.toJSON === 'function' ? headers.toJSON() : headers;
  const key = Object.keys(flat).find(k => k.toLowerCase() === name);
  const value = key ? flat[key] : undefined;
  return typeof value === 'string' && value ? value : undefined;
}

export default class Api {
  readonly apiSauceInstance: ApisauceInstance;
  readonly lmsApiInstance: ApisauceInstance;
  readonly sampleInstance: ApisauceInstance;
  readonly LIST_PER_PAGE = 20;
  readonly REQUEST_TIMEOUT_LENGTH = 120000;
  // A quiz's questions are small; a learner waits at the quiz screen, so a
  // hanging connection (no uplink, a captive portal) gives up much sooner
  // than the default and reads as unreachable (TIMEOUT_ERROR).
  readonly QUIZ_REQUEST_TIMEOUT_LENGTH = 10000;
  // The lists a learner drills through (curricula, grades, modules, the
  // lessons of a module): small answers, and the learner is waiting on them
  // with, at best, a saved copy on screen. A hanging connection gives up
  // sooner than the default and reads as unreachable (TIMEOUT_ERROR).
  readonly LIST_REQUEST_TIMEOUT_LENGTH = 15000;
  // A learning item's own record (the video screen): small, and the learner
  // waits at a blank screen, so a hanging connection gives up in 15 s and
  // reads as unreachable (TIMEOUT_ERROR). The video itself is not fetched here.
  readonly LEARNING_REQUEST_TIMEOUT_LENGTH = 15000;

  constructor() {
    this.apiSauceInstance = apisauce.create({
      baseURL: resolveExpoPublicUrl(
        process.env.EXPO_PUBLIC_BASE_URL,
        'EXPO_PUBLIC_BASE_URL',
        'http://127.0.0.1:3001',
      ),
      headers: {
        'Cache-Control': 'no-cache',
        'Accept-Language': 'en',
        Accept: '*/*',
        'Content-Type': 'application/json',
        // The learning-item types this build renders (design note
        // "Learning items" §8). Student API client only: the central client
        // below must never carry it (central's CORS list does not allow it).
        [LEARNING_ITEM_TYPES_HEADER]: SUPPORTED_LEARNING_ITEM_TYPES_HEADER_VALUE,
        // Ask for each content row's translations and the organisation's
        // content language (bilingual content). Student API client only.
        [CONTENT_TRANSLATIONS_HEADER]: CONTENT_TRANSLATIONS_HEADER_VALUE,
      },
      timeout: this.REQUEST_TIMEOUT_LENGTH,
    });

    this.lmsApiInstance = apisauce.create({
      baseURL: resolveExpoPublicUrl(
        process.env.EXPO_PUBLIC_SYNC_URL,
        'EXPO_PUBLIC_SYNC_URL',
        'http://127.0.0.1:3000',
      ),
      headers: {
        'Cache-Control': 'no-cache',
        'Accept-Language': 'en',
        Accept: '*/*',
      },
      timeout: this.REQUEST_TIMEOUT_LENGTH,
    });

    this.sampleInstance = apisauce.create({
      baseURL: 'https://reqbin.com',
      timeout: this.REQUEST_TIMEOUT_LENGTH,
    });

    this.apiSauceInstance.addAsyncRequestTransform(requestTransform);
    const studentResponseTransform: AsyncResponseTransform = async response => {
      if (response.status === 401) this.notifyUnauthorized(response);
      await responseTransform(response);
    };
    this.apiSauceInstance.addAsyncResponseTransform(studentResponseTransform);
    this.lmsApiInstance.addAsyncRequestTransform(requestTransform);
    this.lmsApiInstance.addAsyncResponseTransform(responseTransform);
    this.sampleInstance.addAsyncRequestTransform(requestTransform);
    this.sampleInstance.addAsyncResponseTransform(responseTransform);
  }

  // The bearer header the session is currently using, so a 401 can tell
  // "the server refused this session" from "an unauthenticated call was
  // refused" and from a late answer to a request sent under an older token.
  private sessionAuthorization?: string;
  private unauthorizedHandler?: () => unknown;

  setHeaders(headers: HEADERS): void {
    this.apiSauceInstance.setHeaders(headers);
    this.lmsApiInstance.setHeaders(headers);
    const authorization = readHeader(headers as Record<string, any>, 'authorization');
    if (authorization) this.sessionAuthorization = authorization;
  }

  // Registered by the app shell: called once when the server refuses (401)
  // the token the session is using. The handler ends the session.
  setUnauthorizedHandler(handler: (() => unknown) | undefined): void {
    this.unauthorizedHandler = handler;
  }

  private notifyUnauthorized(response: {
    config?: { url?: string; headers?: Record<string, any> };
  }): void {
    const handler = this.unauthorizedHandler;
    const session = this.sessionAuthorization;
    if (!handler || !session) return;
    // Sign-in answers for itself (wrong credentials is not a dead session).
    if (response.config?.url?.includes('auth/login')) return;
    // Only the answer to a request that carried the current token counts.
    if (readHeader(response.config?.headers, 'authorization') !== session) return;
    // Forget the session before calling out, so a second refused request
    // arriving behind this one finds nothing to end: no loop.
    this.sessionAuthorization = undefined;
    try {
      Promise.resolve(handler()).catch(() => {});
    } catch {
      // The handler must never turn a refused request into a different error.
    }
  }

  // Logout must remove the token from both apisauce instances, not just the
  // redux store — setHeaders() only ever adds/overwrites headers, so a
  // stale authorization header otherwise survives sign-out and keeps
  // authenticating requests made after logout.
  clearAuthHeader(): void {
    this.apiSauceInstance.deleteHeader('authorization');
    this.lmsApiInstance.deleteHeader('authorization');
    this.sessionAuthorization = undefined;
  }

  /**
   *
   * 400 = unmatch credential
   * 404 = not found
   * 500 = server error
   */
  async login(
    payload: EdtechLoginPayload,
  ): Promise<ApiResponse<EdtechLoginResponse, EdtechLoginResponse>> {
    return this.apiSauceInstance.post<EdtechLoginResponse>(
      '/auth/login',
      payload,
    );
  }

  // Per-school UI theme + branding, resolved by school name. Always 200;
  // unknown school names fall back to the kids theme server-side.
  async fetchBranding(
    schoolName: string,
  ): Promise<ApiResponse<BrandingResponse, BrandingResponse>> {
    return this.apiSauceInstance.get<BrandingResponse>('school/branding', {
      schoolname: schoolName,
    });
  }

  async lmsLogin(
    payload: LmsLoginPayload,
  ): Promise<ApiResponse<EdtechLoginResponse, EdtechLoginResponse>> {
    return this.lmsApiInstance.post<EdtechLoginResponse>(
      '/auth/school/login',
      payload,
    );
  }
  // First fetch Subject
  async fetchSubjects(): Promise<
    ApiResponse<SubjectResponse, SubjectResponse>
  > {
    return this.apiSauceInstance.get<SubjectResponse>(
      'curriculum/subjects',
      {},
      { timeout: this.LIST_REQUEST_TIMEOUT_LENGTH },
    );
  }

  // Second fetch Course using SubjectId
  async fetchCourses(
    curriculumId: string,
  ): Promise<ApiResponse<CourseResponse, CourseResponse>> {
    return this.apiSauceInstance.get<CourseResponse>(
      `grade/curriculum/${curriculumId}`,
      {},
      { timeout: this.LIST_REQUEST_TIMEOUT_LENGTH },
    );
  }

  // Cross-curriculum progress summary (student/progress/summary) -- used
  // by the "My progress" screen. Envelope is { data, error }; numbers may
  // arrive as strings/null and still need normalising on the way into the
  // store.
  async fetchProgressSummary(): Promise<
    ApiResponse<ProgressSummaryResponse, ProgressSummaryResponse>
  > {
    return this.apiSauceInstance.get<ProgressSummaryResponse>(
      'student/progress/summary',
    );
  }

  // Awards overview: every awardable level of the learner's curricula with its
  // progress and award (if earned), plus awards kept from levels that are no
  // longer live. Same envelope as the progress summary.
  async fetchAwardsOverview(): Promise<
    ApiResponse<AwardsOverviewResponse, AwardsOverviewResponse>
  > {
    return this.apiSauceInstance.get<AwardsOverviewResponse>(
      'student/awards/overview',
    );
  }

  // Certificates overview: issued certificates and, for tiers set to
  // Certificate, what is left to earn. 404 on a server that predates it.
  async fetchCertificatesOverview(): Promise<
    ApiResponse<CertificatesOverviewResponse, CertificatesOverviewResponse>
  > {
    return this.apiSauceInstance.get<CertificatesOverviewResponse>(
      'student/certificates/overview',
    );
  }

  // Third fetch Unit using CourseId
  async fetchUnits(
    courseId: string,
  ): Promise<ApiResponse<UnitResponse, UnitResponse>> {
    return this.apiSauceInstance.get<UnitResponse>(
      `level/grade/${courseId}`,
      {},
      { timeout: this.LIST_REQUEST_TIMEOUT_LENGTH },
    );
  }

  // Fetch every level row, unscoped by course — used to resolve a level's
  // header data when the redux selection doesn't cover the requested id
  // (e.g. a deep reload / shared link with no selection in the store).
  async fetchAllUnits(): Promise<
    ApiResponse<LevelIndexResponse, LevelIndexResponse>
  > {
    return this.apiSauceInstance.get<LevelIndexResponse>('level/all');
  }

  // Fetch every course row, unscoped by curriculum — see fetchAllUnits.
  async fetchAllCourses(): Promise<
    ApiResponse<CourseIndexResponse, CourseIndexResponse>
  > {
    return this.apiSauceInstance.get<CourseIndexResponse>('grade/all');
  }

  // Every level the learner has access to, grouped by curriculum → grade —
  // powers the Library tab. responseTransform above throws on a non-ok
  // response, so callers must catch (see useLibrary) rather than branch on
  // response.ok the way useLevel/useUnit do.
  async fetchLibrary(): Promise<ApiResponse<LibraryResponse, LibraryResponse>> {
    return this.apiSauceInstance.get<LibraryResponse>('level/library');
  }

  // Fourth fetch Level using UnitId
  async fetchLevels(
    unitId: string,
  ): Promise<ApiResponse<LevelResponse, LevelResponse>> {
    return this.apiSauceInstance.get<LevelResponse>(
      `lesson/level/${unitId}`,
      {},
      { timeout: this.LIST_REQUEST_TIMEOUT_LENGTH },
    );
  }

  // Finally fetch Chapters using LevelId
  async fetchChapters(
    lessonId: string,
  ): Promise<ApiResponse<LessonResponse, LessonResponse>> {
    return this.apiSauceInstance.get<LessonResponse>(
      `lesson/${lessonId}/learning`,
    );
  }

  // Per-activity status/progress for a lesson (learnings/practices/quizzes),
  // used to render status icons and the "next activity" CTA. See
  // src/models/Lesson.ts LessonActivityProgress for the shape.
  async fetchActivityProgress(
    lessonId: string,
  ): Promise<
    ApiResponse<LessonActivityProgressResponse, LessonActivityProgressResponse>
  > {
    return this.apiSauceInstance.get<LessonActivityProgressResponse>(
      `lesson/${lessonId}/activities/progress`,
    );
  }

  // Per-lesson step structure + status for every lesson in a level, in one
  // call — the level-screen sibling of fetchActivityProgress above. See
  // src/models/Lesson.ts LevelSteps for the shape.
  async fetchLevelSteps(
    levelId: string,
  ): Promise<ApiResponse<LevelStepsResponse, LevelStepsResponse>> {
    return this.apiSauceInstance.get<LevelStepsResponse>(
      `lesson/level/${levelId}/steps`,
    );
  }

  // Use to fetch the video content for lesson
  async fetchVideoPath(
    lessonLearningId: string,
  ): Promise<ApiResponse<LessonLearningResponse, LessonLearningResponse>> {
    return this.apiSauceInstance.get<LessonLearningResponse>(
      `lesson/learning/${lessonLearningId}`,
      {},
      { timeout: this.LEARNING_REQUEST_TIMEOUT_LENGTH },
    );
  }

  // Save student video progress
  async saveVideoProgress(
    lessonLearningid: string,
    progress: VideoProgressPayload,
  ): Promise<any> {
    return this.apiSauceInstance.post(
      `lesson/learning/${lessonLearningid}/progress`,
      progress,
    );
  }

  // Use to fetch the practice content
  async fetchPractice(
    lessonPracticeId: string,
  ): Promise<ApiResponse<LessonPracticeResponse, LessonPracticeResponse>> {
    return this.apiSauceInstance.get<LessonPracticeResponse>(
      `question/practice/${lessonPracticeId}`,
      {},
      { timeout: this.QUIZ_REQUEST_TIMEOUT_LENGTH },
    );
  }

  // Use to fetch the quiz content
  async fetchQuiz(
    lessonQuizId: string,
  ): Promise<ApiResponse<LessonQuizResponse, LessonQuizResponse>> {
    return this.apiSauceInstance.get<LessonQuizResponse>(
      `question/quiz/${lessonQuizId}`,
      {},
      { timeout: this.QUIZ_REQUEST_TIMEOUT_LENGTH },
    );
  }

  // The module (level) quiz's questions. The content-translations header is
  // a default header of every request (see the client setup), as for
  // fetchQuiz. A level with no switched-on question answers 404.
  async fetchLevelQuiz(
    levelId: string,
  ): Promise<ApiResponse<LevelQuizResponse, LevelQuizResponse>> {
    return this.apiSauceInstance.get<LevelQuizResponse>(
      `question/level/${levelId}`,
      {},
      { timeout: this.QUIZ_REQUEST_TIMEOUT_LENGTH },
    );
  }

  async savePracticeResult(
    lessonPracticeId: string,
    result: PracticeResult,
  ): Promise<any> {
    return this.apiSauceInstance.post(
      `result/lesson/practice/${lessonPracticeId}`,
      result,
    );
  }

  async saveQuizResult(lessonQuizId: string, result: QuizResult) {
    return this.apiSauceInstance.post(
      `result/lesson/quiz/${lessonQuizId}`,
      result,
    );
  }

  async saveLevelQuizResult(levelId: string, result: LevelQuizResult) {
    return this.apiSauceInstance.post(
      `result/level/quiz/${levelId}`,
      result,
    );
  }

  async fetchBaselineCurriculum({
    curriculumid,
    schoolname,
    studentid,
    baselineDateTime,
  }: BaselineCurriculumPayload): Promise<any> {
    return this.apiSauceInstance.post(
      `curriculum/baseline/${curriculumid}/${schoolname}/${studentid}`,
      { baselineDateTime },
    );
  }

  async trashStudentProgress(): Promise<any> {
    return this.apiSauceInstance.get('student/progress');
  }

  // LMS Related

  async fetchStandard(
    schoolName: string,
  ): Promise<ApiResponse<StandardResponse, StandardResponse>> {
    return this.apiSauceInstance.get<StandardResponse>('teacher/standard/all', {
      schoolname: schoolName,
    });
  }

  async fetchCurriculum(
    schoolName: string,
  ): Promise<ApiResponse<CurriculumResponse, CurriculumResponse>> {
    return this.apiSauceInstance.get<CurriculumResponse>('curriculum/all', {
      schoolname: schoolName,
    });
  }

  async fetchCourse(
    curId: string,
  ): Promise<ApiResponse<CourseResponse, CourseResponse>> {
    return this.apiSauceInstance.get<CourseResponse>('grade/all', {
      curid: curId,
    });
  }

  async fetchLevel(
    courseId: string,
  ): Promise<ApiResponse<UnitResponse, UnitResponse>> {
    return this.apiSauceInstance.get<UnitResponse>('level/all', {
      gradeid: courseId,
    });
  }

  async fetchLesson(
    levelId: string,
  ): Promise<ApiResponse<LessonListResponse, LessonListResponse>> {
    return this.apiSauceInstance.get<LessonListResponse>('lesson/all', {
      levelid: levelId,
    });
  }

  async fetchStudentProgress(
    payload: TeacherStudentProgressPayload,
  ): Promise<
    ApiResponse<TeacherStudentProgressResponse, TeacherStudentProgressResponse>
  > {
    return this.apiSauceInstance.post<TeacherStudentProgressResponse>(
      'teacher/studentprogress',
      payload,
    );
  }

  async fetchTeacherProfile(
    standardId: string,
  ): Promise<ApiResponse<TeacherProfileResponse, TeacherProfileResponse>> {
    return this.apiSauceInstance.get<TeacherProfileResponse>(
      'teacher/profile',
      {
        standard: standardId,
      },
    );
  }

  async fetchStudentList(standardId: string) {
    return this.apiSauceInstance.get('teacher/customstudents');
  }

  async fetchCountries() {}

  async fetchSchools() {}

  async fetchCurriculums() {}

  async fetchGrades() {}

  async downloadDataFromRpi() {
    return this.apiSauceInstance.get('export/log');
  }

  async uploadToCloud(payload) {
    return this.lmsApiInstance.put('log/import', payload);
  }

  async uploadToRpi(payload) {
    return this.apiSauceInstance.put('import/master', payload);
  }

  async Ping() {
    return this.sampleInstance.put('/echo/put/json', {
      Id: 12345,
      Customer: 'John Smith',
      Quantity: 1,
      Price: 10.0,
    });
  }
}
