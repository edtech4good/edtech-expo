export interface NavItem {
  title: string;
  icon: string;
  url: string;
  route: string;
  /** Current only at its own address: other items' pages are below it. */
  exact?: boolean;
}

export const studentNavItems: Array<NavItem> = [
  {
    title: 'drawer.home',
    icon: 'home',
    url: '/home/courses',
    route: '/home/subjects',
  },
  {
    title: 'drawer.profile',
    icon: 'account-circle',
    url: '/profile',
    route: '/profile',
  },
];

// Corporate-only variant of studentNavItems, adding the Library tab/rail
// item (corporate nav = Home · Library · Profile). Kept separate rather than
// adding Library to studentNavItems itself, because the kids menu is built
// from that list too (kidsStudentNavItems) and must not gain a Library entry.
// Only NavRail (corporate tablet) reads this list; the corporate phone Tabs
// bar is configured directly in app/(app)/(home)/_layout.tsx rather than from
// either list.
export const corporateStudentNavItems: Array<NavItem> = [
  {
    title: 'drawer.home',
    icon: 'home',
    url: '/home/courses',
    route: '/home/subjects',
  },
  {
    title: 'drawer.library',
    icon: 'local-library',
    url: '/library',
    route: '/library',
  },
  {
    title: 'drawer.profile',
    icon: 'account-circle',
    url: '/profile',
    route: '/profile',
  },
];

// My progress (its own route, app/(app)/(home)/progress). The tablet
// NavRail, the desktop NavSidebar and the kids menu add it after Home.
export const progressNavItem: NavItem = {
  title: 'screen.myProgress.title',
  icon: 'insert-chart-outlined',
  url: '/progress',
  route: '/progress',
};

/** The kids learner's menu (CustomDrawer): Home, My progress, Profile. */
export const kidsStudentNavItems: Array<NavItem> = [
  studentNavItems[0],
  progressNavItem,
  studentNavItems[1],
];

// Routes with no nav item of their own that belong to one: while the award or
// certificate detail is open, My progress is the active item in the rail and
// sidebar; one learner belongs to Learners, a lesson's scores and the module
// quiz to Scores.
const ACTIVE_NAV_ROUTE_ALIAS: Record<string, string> = {
  'progress/award': 'progress/index',
  'progress/certificate': 'progress/index',
  'learners/[studentid]': 'learners/index',
  'scores/[lessonid]': 'scores/index',
  'scores/module/[levelid]': 'scores/index',
  // A lesson seen as learners see it is opened from Scores.
  preview: 'scores/index',
};

/** The navigator route name whose nav item should show as active. */
export function activeNavRouteName(routeName: string | undefined) {
  return routeName ? ACTIVE_NAV_ROUTE_ALIAS[routeName] ?? routeName : routeName;
}

/**
 * Whether `item` is where the person is, from the current path. A learner's
 * Home covers every screen under /home; other items cover their own route and
 * what is under it, and the award and certificate pages count as My progress.
 * An `exact` item covers its own route only.
 */
export function isNavItemCurrent(item: NavItem, pathname: string): boolean {
  const path = pathname
    .replace(/^\/+|\/+$/g, '')
    .replace(/^teacher\/preview(?=\/|$)/, 'teacher/scores');
  const current = activeNavRouteName(path) ?? '';
  const own = item.route.replace(/^\//, '');
  const section = own.startsWith('home/') ? 'home' : own;
  if (item.exact) return current === section;
  return current === section || current.startsWith(`${section}/`);
}

/**
 * A teacher's menu: My class (in the corporate design, My cohort), Learners,
 * Scores, Profile. The corporate phone's tab bar is configured directly in
 * app/(app)/teacher/_layout.tsx; every other menu reads this list.
 */
export function teacherNavItems(isCorporate: boolean): Array<NavItem> {
  return [
    {
      title: isCorporate ? 'teacher.nav.cohort' : 'teacher.nav.class',
      icon: 'home',
      url: '/teacher',
      route: '/teacher',
      // Every other teacher address begins with this one.
      exact: true,
    },
    {
      title: 'teacher.nav.learners',
      icon: 'people',
      url: '/teacher/learners',
      route: '/teacher/learners',
    },
    {
      title: 'teacher.nav.scores',
      icon: 'insert-chart-outlined',
      url: '/teacher/scores',
      route: '/teacher/scores',
    },
    {
      title: 'drawer.profile',
      icon: 'account-circle',
      url: '/teacher/profile',
      route: '/teacher/profile',
    },
  ];
}

/** What the drawer menu lists for a person: a learner's (role 4) or a teacher's. */
export function drawerNavItems(
  schooluserrole: number | undefined,
  isCorporate: boolean,
): Array<NavItem> {
  return schooluserrole === 4
    ? kidsStudentNavItems
    : teacherNavItems(isCorporate);
}
