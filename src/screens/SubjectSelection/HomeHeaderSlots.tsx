/**
 * Where the Home header's data-blocked parts will go (A-14). Each slot is
 * mounted only behind its switch in homeHeader.ts, which is off today, so none
 * of them draws anything. They return null on purpose: when the data exists,
 * the slot is filled in at the same time as the switch is turned on.
 */

/** Notifications bell with its count badge. Needs notifications (D-15). Its spoken name needs a reviewed string first. */
export function HomeBellSlot() {
  return null;
}

/** Horizontally scrolling category chips. Needs category data on curricula. */
export function HomeCategoryChipsSlot() {
  return null;
}

/** "Continue learning" row (ContinueLearningRow). Needs a resume-where-you-left-off endpoint. */
export function HomeContinueLearningSlot() {
  return null;
}
