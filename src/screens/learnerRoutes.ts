/**
 * Where the lesson, video, practice, quiz and result screens go next. A
 * learner's addresses are the default; whoever shows those screens somewhere
 * else provides a map of their own (LearnerRoutesContext).
 */
import { createContext, useContext } from 'react';

/** A path, or a path with what it has to carry. */
export type Address = string | { pathname: string; params: Record<string, string> };

export interface LearnerRoutes {
  /** When there is no lesson to show; where there is `leave`, that is done. */
  home?: string;
  /** A lesson's page. */
  lessons: Address;
  /** A module's page. */
  levels: string;
  /** The result of a module quiz (the screen adds which module). */
  result: string;
  lessonResult: Address;
  learning: Address;
  practice: Address;
  quiz: Address;
  /**
   * Where the screens are shown from somewhere else: leaves them all, in place
   * of going to their home or to a module's page.
   */
  leave?: () => void;
  /** A quiz's address may name the question to open at (`start`). */
  opensAtQuestion: boolean;
}

export const LEARNER_ROUTES: LearnerRoutes = {
  home: '/home/subjects',
  lessons: '/home/lessons',
  levels: '/home/levels',
  result: '/home/result',
  lessonResult: '/home/result',
  learning: 'home/lessons/1',
  practice: 'home/practices/1',
  quiz: 'home/quizzes/1',
  opensAtQuestion: false,
};

/** An address with the parameters a screen has for it; the map's own win. */
export function withParams(address: Address, params?: Record<string, string>) {
  if (typeof address === 'string') return { pathname: address, params };
  return { pathname: address.pathname, params: { ...params, ...address.params } };
}

export const LearnerRoutesContext = createContext<LearnerRoutes>(LEARNER_ROUTES);

export const useLearnerRoutes = () => useContext(LearnerRoutesContext);
