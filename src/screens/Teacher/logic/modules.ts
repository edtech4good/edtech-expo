// Which module a teacher sees first.

/**
 * The module most learners are at now; equal ones in the order they come in
 * (teaching order). When nobody is at any, that is the first.
 */
export function defaultModule<T extends { current: number }>(
  modules: readonly T[] | undefined,
): T | undefined {
  return modules?.reduce<T | undefined>(
    (best, module) => (!best || module.current > best.current ? module : best),
    undefined,
  );
}
