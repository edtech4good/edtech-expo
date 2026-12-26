/**
 * The two session rules the app shares, kept free of React, Redux and
 * expo-router so a plain `tsx` script can test them
 * (src/services/__tests__/session.ts):
 *
 * - where a signed-in user belongs (the sign-in flow and the restore at
 *   start-up both ask `routeForProfile`, so they cannot drift apart), and
 * - how a session ends (sign-out and a refused token both run `endSession`).
 */
import type { Profile } from '@/models';
import Decoder from '@/utils/decoder/Decoder';

export const LOGIN_ROUTE = '/login';
export const LEARNER_HOME_ROUTE = '/home';
export const TEACHER_HOME_ROUTE = '/teacher';

// schooluserrole 4 is a learner; every other role lands on the teacher side.
// This is the rule sign-in has always used.
const LEARNER_ROLE = 4;

export function routeForProfile(profile: Pick<Profile, 'schooluserrole'>) {
  return profile.schooluserrole === LEARNER_ROLE
    ? LEARNER_HOME_ROUTE
    : TEACHER_HOME_ROUTE;
}

export function isLearner(profile: Pick<Profile, 'schooluserrole'>) {
  return routeForProfile(profile) === LEARNER_HOME_ROUTE;
}

/**
 * Where a freshly started app belongs, from what start-up restored. A token
 * with no profile cannot be placed (the role lives in the profile), so it
 * counts as signed out: the caller drops the stale token.
 */
export function startRoute(session: {
  accessToken?: string | null;
  profile?: Pick<Profile, 'schooluserrole'> | null;
}): string {
  if (!session.accessToken || !session.profile) return LOGIN_ROUTE;
  return routeForProfile(session.profile);
}

/**
 * The routes a cold start opens on: '/' (which redirects to login) and the
 * login screen itself. A web reload on any other path is already where the
 * user was and must not be moved.
 */
export function isEntryPath(pathname: string | null | undefined): boolean {
  return !pathname || pathname === '/' || pathname === LOGIN_ROUTE;
}

/**
 * Whether start-up should leave a signed-in teacher where the app was opened:
 * on one of the teacher's own addresses (a web reload, a link). Moving them
 * would lose the page, and a tab bar does jump if told to go home while the
 * router still reports '/'. A learner's start-up is not affected.
 */
export function keepsOpenedPage(
  openedOn: string | null | undefined,
  target: string | null | undefined,
): boolean {
  if (target !== TEACHER_HOME_ROUTE) return false;
  return isTeacherPath(openedOn);
}

export function isTeacherPath(pathname: string | null | undefined): boolean {
  return (
    pathname === TEACHER_HOME_ROUTE ||
    !!pathname?.startsWith(`${TEACHER_HOME_ROUTE}/`)
  );
}

/**
 * What start-up still has to do for a restored session: `openedOn` is the
 * address the app was opened on, `target` where the user belongs and `pathname`
 * what the router says now.
 * - 'go': navigate to `target`.
 * - 'wait': navigate nowhere; the router has not reported the opened page yet.
 * - 'done': the user is where they should be.
 */
export function startStep(
  openedOn: string | null | undefined,
  target: string,
  pathname: string | null | undefined,
): 'go' | 'wait' | 'done' {
  if (keepsOpenedPage(openedOn, target)) {
    return isTeacherPath(pathname) ? 'done' : 'wait';
  }
  return isEntryPath(pathname) ? 'go' : 'done';
}

// Developer tools that are reachable on purpose without signing in (the
// long-press on the dev theme pill opens the gallery on the login screen).
const DEV_TOOL_PATHS = ['/gallery', '/kit-gallery', '/drag-lab'];

/**
 * The guard behind every protected screen: with no token, any path other
 * than an entry route (or a developer tool) belongs to login. It covers a
 * web tab opened straight onto /home, and the moment after a session ends
 * mid-lesson, when a screen's own `router.replace('/home/result')` or
 * `router.back()` lands on a protected path with nobody signed in.
 */
export function needsLogin(state: {
  accessToken?: string | null;
  pathname?: string | null;
}): boolean {
  if (state.accessToken) return false;
  if (isEntryPath(state.pathname)) return false;
  return !DEV_TOOL_PATHS.includes(state.pathname as string);
}

/**
 * The profile the API put in the token's payload: the same read sign-in does.
 * Used when a restored token has no remembered profile (web keeps the profile
 * in storage shared by every tab, so another tab may have cleared it).
 * Undefined for anything that is not a token with a role in it.
 */
export function profileFromToken(token: string): Profile | undefined {
  try {
    const profile = JSON.parse(Decoder(token)) as Profile;
    return typeof profile?.schooluserrole === 'number' ? profile : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Who this start-up belongs to: the token's own profile is the truth. The
 * remembered profile (web keeps it in storage shared by every tab, so another
 * tab's sign-in may have replaced it) is used only when it is the token's own
 * account, because it can carry richer fields than the token; otherwise the
 * token's profile wins and replaces it. A token that cannot be read gives no
 * way to compare, so the remembered profile stays as it was.
 */
export function restoreProfile(
  accessToken: string,
  stored: Profile | undefined,
): Profile | undefined {
  const fromToken = profileFromToken(accessToken);
  if (!fromToken) return stored;
  if (stored && stored.schooluserid === fromToken.schooluserid) return stored;
  return fromToken;
}

export interface EndSessionDeps {
  /** Removes the token from the API client's headers. Runs first, synchronously. */
  clearAuthHeader: () => void;
  /** Resets the redux slices (the profile and the access token with them). */
  clearStore: () => unknown;
  /** Removes the token from SecureStore (sessionStorage on web). */
  clearStoredToken: () => Promise<void>;
  /** Lands on the login screen. */
  goToLogin: () => void;
}

/**
 * Ends the signed-in session: sign-out and a token the server refused take
 * this one path. The header goes first and synchronously so a second refused
 * request arriving behind the first finds nothing left to end. The login
 * screen is reached even if clearing storage fails: leaving the user on an
 * authenticated-looking screen would be worse than a clear that failed.
 */
export async function endSession(deps: EndSessionDeps): Promise<void> {
  deps.clearAuthHeader();
  try {
    await deps.clearStore();
    await deps.clearStoredToken();
  } finally {
    deps.goToLogin();
  }
}
