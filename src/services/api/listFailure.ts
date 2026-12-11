import { isNetworkProblem } from './networkProblem';

/** Why a page has nothing to show: it needs a connection, or it cannot be had. */
export type ListUnavailableReason = 'needsConnection' | 'unavailable';

/**
 * The server answered "not found": the learner no longer has this content
 * (not assigned any more, or switched off). An empty scope is a 200 with an
 * empty list, never a 404.
 */
export function isGone(failure: unknown): boolean {
  return (failure as { status?: number } | null | undefined)?.status === 404;
}

/**
 * What a failed list request means for the learner. No answer at all (offline,
 * unreachable, timed out) says the page needs a connection; any other answer
 * (the server refused it, or it sent nothing usable) says it cannot be opened
 * right now. `problem` is apisauce's, found on the thrown error or on a
 * non-ok response. Kept free of native imports so a test can load it.
 */
export function failureReason(failure: unknown): ListUnavailableReason {
  const problem = (failure as { problem?: string } | null | undefined)?.problem;
  return isNetworkProblem(problem) ? 'needsConnection' : 'unavailable';
}
