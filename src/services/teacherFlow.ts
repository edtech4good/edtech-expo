// How a teacher page's answer is asked for and kept. Dependency-injected (no
// store, no react-native), so `yarn test:teacher` runs it under plain node;
// hooks/useTeacherPage.ts wires it to the real store.
import { TeacherChoiceActions } from '@/redux/slices/TeacherChoiceSlice';
import { teacherKeys, TeacherPagesActions } from '@/redux/slices/TeacherPagesSlice';
import type {
  TeacherClassesAnswer,
  TeacherLearnerAnswer,
  TeacherOverviewAnswer,
} from '@/models';
import { knownCertificates, knownReasons } from '@/screens/Teacher/logic/known';
import { failureReason, isGone, type ListUnavailableReason } from './api/listFailure';

/** A kept answer younger than this is not asked for again when a page opens. */
export const TEACHER_FRESH_MS = 15_000;

export type TeacherRequest = () => Promise<unknown>;

export interface TeacherFetchEnv {
  ownerId(): string | undefined;
  session(): number;
  chosenClassId(): string | null;
  dispatch(action: unknown): unknown;
  now(): number;
}

/** What is going on with one key's request. */
export interface TeacherStatus {
  asking: boolean;
  /** Why the last request failed; null after a success. */
  failure: ListUnavailableReason | null;
  /** The server answered 404. */
  gone: boolean;
}

// ----------------------------------------------------------------- state
// Shared by every page, so two that show one key ask once and both know how it
// went. Session-only.
const IDLE: TeacherStatus = { asking: false, failure: null, gone: false };
const statuses = new Map<string, TeacherStatus>();
const running = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();

export const teacherStatusId = (session: number, ownerId: string, key: string) =>
  `${session}|${ownerId}|${key}`;

export const teacherStatus = (id: string | null): TeacherStatus =>
  (id ? statuses.get(id) : undefined) ?? IDLE;

export function subscribeTeacherStatus(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function setStatus(id: string, status: TeacherStatus): void {
  statuses.set(id, status);
  listeners.forEach(listener => listener());
}

export function resetTeacherFlowForTest(): void {
  statuses.clear();
  running.clear();
}

// -------------------------------------------------------- what an answer is
const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const objects = (v: unknown, ...parts: string[]) =>
  isObject(v) && parts.every(part => isObject(v[part]));
const lists = (v: unknown, ...parts: string[]) =>
  isObject(v) && parts.every(part => Array.isArray(v[part]));
const every = (v: unknown, test: (item: unknown) => boolean) =>
  Array.isArray(v) && v.every(test);

const COMPLETE: Record<string, (data: Record<string, unknown>) => boolean> = {
  classes: d => lists(d, 'classes'),
  overview: d =>
    objects(d, 'recent', 'class', 'totals') &&
    lists(d, 'modules', 'newawards', 'newcertificates') &&
    every(d.learners, learner => lists(learner, 'reasons')),
  learner: d =>
    objects(d, 'learner', 'totals') &&
    lists(d, 'reasons', 'modules', 'quizzes', 'awards', 'certificates'),
  module: d =>
    objects(d, 'class', 'level') &&
    lists(d, 'learners') &&
    (d.levelquiz === null || lists(d.levelquiz, 'results')) &&
    every(
      d.lessons,
      lesson =>
        isObject(lesson) && every(lesson.quizzes, quiz => lists(quiz, 'results')),
    ),
  lesson: d =>
    objects(d, 'class', 'level') &&
    lists(d, 'learners') &&
    every(d.quizzes, quiz => lists(quiz, 'results', 'questions')),
};
COMPLETE.quiz = COMPLETE.lesson;

/** Whether `data` has what the page of `key` needs to be drawn. */
export function isCompleteTeacherAnswer(key: string, data: unknown): boolean {
  const test = COMPLETE[key.split('/')[0]];
  return !!test && isObject(data) && typeof data.asof === 'string' && test(data);
}

/** A complete answer without the kinds of things this app does not know. */
const KNOWN: Record<string, (data: unknown) => unknown> = {
  overview: data => {
    const answer = data as TeacherOverviewAnswer;
    return {
      ...answer,
      learners: answer.learners.map(l => ({ ...l, reasons: knownReasons(l.reasons) })),
      newcertificates: knownCertificates(answer.newcertificates),
    };
  },
  learner: data => {
    const answer = data as TeacherLearnerAnswer;
    return {
      ...answer,
      reasons: knownReasons(answer.reasons),
      certificates: knownCertificates(answer.certificates),
    };
  },
};

type Outcome =
  | { kind: 'ok'; data: unknown }
  | { kind: 'gone' }
  | { kind: 'failed'; reason: ListUnavailableReason };

const failed = (failure: unknown): Outcome =>
  isGone(failure) ? { kind: 'gone' } : { kind: 'failed', reason: failureReason(failure) };

function read(key: string, response: unknown): Outcome {
  const answer = response as { ok?: boolean; data?: { data?: unknown; error?: unknown } | null };
  if (!answer?.ok) return failed(response);
  const data = answer.data?.data;
  if (answer.data?.error || !isCompleteTeacherAnswer(key, data)) return failed(null);
  const known = KNOWN[key.split('/')[0]];
  return { kind: 'ok', data: known ? known(data) : data };
}

// ----------------------------------------------------------------- asking
/**
 * Ask for `key` and keep the answer under it, for the teacher who asked. An
 * answer that arrives after that teacher signed out is dropped. A request
 * already out for the key is joined, not repeated. Never throws.
 */
export function askTeacher(
  env: TeacherFetchEnv,
  key: string,
  request: TeacherRequest,
): Promise<void> {
  const ownerId = env.ownerId();
  if (!ownerId) return Promise.resolve();
  const session = env.session();
  const id = teacherStatusId(session, ownerId, key);
  const out = running.get(id);
  if (out) return out;

  setStatus(id, { asking: true, failure: teacherStatus(id).failure, gone: false });

  // How old an answer is counts from when it was asked for: one that a sleeping
  // device receives an hour later is an hour old.
  const sent = env.now();
  const run = async () => {
    let outcome: Outcome;
    try {
      outcome = read(key, await request());
    } catch (e) {
      outcome = failed(e);
    }
    // Never settle before `running` holds this request (a request that throws
    // at once would otherwise stay in it).
    await null;
    running.delete(id);
    if (env.ownerId() !== ownerId || env.session() !== session) {
      setStatus(id, IDLE);
      return;
    }
    if (outcome.kind === 'ok') {
      env.dispatch(
        TeacherPagesActions.save({ ownerId, key, data: outcome.data, savedAt: sent }),
      );
      // A class that is gone from the list takes what was kept about it, and is
      // no longer the chosen one.
      if (key === teacherKeys.classes) {
        const { classes } = outcome.data as TeacherClassesAnswer;
        const classIds = classes.map(c => c?.standardid);
        env.dispatch(TeacherPagesActions.keepClasses({ ownerId, classIds }));
        const chosen = env.chosenClassId();
        if (chosen && !classIds.includes(chosen)) {
          env.dispatch(TeacherChoiceActions.chooseClass(null));
        }
      }
      setStatus(id, IDLE);
    } else if (outcome.kind === 'gone') {
      // Gone before it is forgotten: a page that loses an answer asks again,
      // unless there is nothing to ask for.
      setStatus(id, { asking: false, failure: null, gone: true });
      env.dispatch(TeacherPagesActions.forget({ ownerId, key }));
    } else {
      setStatus(id, { asking: false, failure: outcome.reason, gone: false });
    }
  };
  const promise = run();
  running.set(id, promise);
  return promise;
}
