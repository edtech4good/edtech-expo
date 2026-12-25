export interface NavItem {
  title: string;
  icon: string;
  url: string;
  route: string;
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
// certificate detail is open, My progress is the active item in the rail and sidebar.
const ACTIVE_NAV_ROUTE_ALIAS: Record<string, string> = {
  'progress/award': 'progress/index',
  'progress/certificate': 'progress/index',
};

/** The navigator route name whose nav item should show as active. */
export function activeNavRouteName(routeName: string | undefined) {
  return routeName ? ACTIVE_NAV_ROUTE_ALIAS[routeName] ?? routeName : routeName;
}

/**
 * Whether `item` is where the person is, from the current path. A learner's
 * Home covers every screen under /home; other items cover their own route and
 * what is under it, and the award and certificate pages count as My progress.
 */
export function isNavItemCurrent(item: NavItem, pathname: string): boolean {
  const current = activeNavRouteName(pathname.replace(/^\/+|\/+$/g, '')) ?? '';
  const own = item.route.replace(/^\//, '');
  const section = own.startsWith('home/') ? 'home' : own;
  return current === section || current.startsWith(`${section}/`);
}

export const teacherNavItems: Array<NavItem> = [
  {
    title: 'drawer.teacherDashboard',
    icon: 'home',
    url: 'teacher/dashboard',
    route: 'teacher/dashboard',
  },
  {
    title: 'drawer.teacherTestScore',
    icon: 'home',
    url: 'teacher/score',
    route: 'teacher/score',
  },
  {
    title: 'drawer.teacherDownload',
    icon: 'home',
    url: 'downloadRpi',
    route: 'downloadRpi',
  },
];

/** What the drawer menu lists for a person: a learner's (role 4) or a teacher's. */
export function drawerNavItems(schooluserrole: number | undefined): Array<NavItem> {
  return schooluserrole === 4 ? kidsStudentNavItems : teacherNavItems;
}

/** The entries of that menu that are pages; "Download" is something to do. */
export function drawerNavPages(schooluserrole: number | undefined): Array<NavItem> {
  return drawerNavItems(schooluserrole).filter(item => item.route !== 'downloadRpi');
}
