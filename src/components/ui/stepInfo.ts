// The state of one kind of step in a lesson. No react-native here, so the
// screens' pure rules (levelPlan) read a state exactly as the dots draw it.

export type StepState = 'done' | 'current' | 'todo';

/**
 * v2.1: a lesson can hold more than one item per type (e.g. two Practice
 * sets). `done`/`total` let the dot's label show progress ("Practice
 * 1/2"); `total` defaults to 1, and the count is only shown when it's
 * greater than 1 (a plain "1/1" would be noise). `state` still drives the
 * dot fill/label color and is derived from the items of that type: done
 * when every item is done, current if any item has been started.
 */
export interface StepInfo {
  state: StepState;
  done?: number;
  total?: number;
}

/** Either a bare state (the pre-v2.1 shape, still used by the level screen's
 * coarse `approximateSteps` estimate) or a full `StepInfo` with counts. */
export type StepInput = StepState | StepInfo;

/** A bare state counts as one item. */
export function toStepInfo(input: StepInput): Required<StepInfo> {
  if (typeof input === 'string') return { state: input, done: 0, total: 1 };
  return { state: input.state, done: input.done ?? 0, total: input.total ?? 1 };
}
