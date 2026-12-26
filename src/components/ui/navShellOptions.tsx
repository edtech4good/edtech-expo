/**
 * The look of the navigation shell, for every layout that has one (the
 * learner's in app/(app)/(home), the teacher's in app/(app)/teacher): the
 * corporate phone's tab bar and headers, and the drawer with its content, which
 * is the corporate rail or side menu when wide and the kids menu otherwise.
 */
import {
  CustomDrawer,
  NavRail,
  NavSidebar,
  NAV_RAIL_WIDTH,
  NAV_SIDEBAR_WIDTH,
} from '@/components';
import { useAppSelector } from '@/redux';
import { getSelectedLanguage } from '@/redux/slices';
import { useFont, useNavShell } from '@/services';
import { MaterialIcons } from '@expo/vector-icons';
import { DrawerContentComponentProps } from '@react-navigation/drawer';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from 'styled-components/native';
import { khmerRoom } from './khmerRoom';

// Khmer tab bar labels (design v2.1 Khmer type scale): 13px/lineHeight 18
// instead of the English 10px — Khmer text is illegible at that size.
// English is left on the navigator's default tabBarStyle/label sizing
// entirely (no height/padding override) so its look is unchanged; Khmer
// gets an explicit taller bar (base height + extra padding) so the bigger
// label doesn't clip against the bar's bottom edge.
const TAB_BAR_LABEL_FONT_SIZE_KM = 13;
const TAB_BAR_LABEL_LINE_HEIGHT_KM = 18;
const TAB_BAR_BASE_HEIGHT_KM = 64;
const TAB_BAR_PADDING_TOP_KM = 8;
const TAB_BAR_PADDING_BOTTOM_KM = 6;

/**
 * Which shell to draw (useNavShell) and the options for it. A layout calls this
 * once, above its choice between <Tabs> and <Drawer>: every hook here then runs
 * on every render, whichever shell is showing.
 */
export function useNavShellOptions() {
  const theme = useTheme();
  const { t } = useTranslation();
  const font = useFont('semi');
  const navShell = useNavShell();
  const { isRail, isSidebar, hasPermanentNav } = navShell;
  const isKhmer = useAppSelector(getSelectedLanguage) === 'km';
  const insets = useSafeAreaInsets();

  // Titles and tab labels are one-line texts: in Khmer they get room below for
  // the lowest signs.
  const headerTitleStyle = {
    fontFamily: font,
    fontSize: theme.fontSizes.h4,
    color: theme.colors.customHeaderTitle,
    ...(isKhmer ? khmerRoom(theme.fontSizes.h4) : {}),
  };

  const tabBarLabelStyle = {
    fontFamily: font,
    fontSize: isKhmer ? TAB_BAR_LABEL_FONT_SIZE_KM : 10,
    ...(isKhmer
      ? {
          lineHeight: TAB_BAR_LABEL_LINE_HEIGHT_KM,
          ...khmerRoom(
            TAB_BAR_LABEL_FONT_SIZE_KM,
            TAB_BAR_LABEL_LINE_HEIGHT_KM,
          ),
        }
      : {}),
  };

  return {
    ...navShell,

    /**
     * For a tab whose page is open without being the focused tab (a detail
     * page under it): keeps it lit. The bar takes its tint colours from the
     * focused screen, so the lit tab's own icon and label carry the colour.
     * Spread after the tab's own options.
     */
    litTabOptions: (icon: keyof typeof MaterialIcons.glyphMap) => ({
      tabBarIcon: ({ size }: { size: number }) => (
        <MaterialIcons name={icon} size={size} color={theme.colors.primary} />
      ),
      tabBarLabelStyle: [tabBarLabelStyle, { color: theme.colors.primary }],
    }),

    /** The <Tabs> screenOptions. */
    tabScreenOptions: {
      headerShown: false,
      tabBarActiveTintColor: theme.colors.primary,
      tabBarInactiveTintColor: theme.colors.onSurfaceVariant,
      tabBarStyle: {
        backgroundColor: theme.colors.surface,
        borderTopWidth: 1,
        borderTopColor: theme.colors.divider,
        ...(isKhmer
          ? {
              height: TAB_BAR_BASE_HEIGHT_KM + insets.bottom,
              paddingTop: TAB_BAR_PADDING_TOP_KM,
              paddingBottom: TAB_BAR_PADDING_BOTTOM_KM + insets.bottom,
            }
          : {}),
      },
      tabBarLabelStyle,
    },

    /** The header of a page reached from the tab bar. */
    phoneHeaderOptions: {
      headerShown: true,
      headerTitleAlign: 'center' as const,
      headerTitleStyle,
      headerShadowVisible: false,
      headerStyle: { backgroundColor: theme.colors.customAppBar },
    },

    /** The <Drawer> screenOptions. */
    drawerScreenOptions: {
      headerTitleAlign: 'center' as const,
      headerTitleStyle,
      drawerPosition: hasPermanentNav ? ('left' as const) : ('right' as const),
      overlayAccessibilityLabel: t('button.close'),
      headerLeft: () => null,
      ...(hasPermanentNav
        ? {
            drawerType: 'permanent' as const,
            drawerStyle: {
              width: isSidebar ? NAV_SIDEBAR_WIDTH : NAV_RAIL_WIDTH,
              borderRightWidth: 0,
              backgroundColor: theme.colors.surface,
            },
          }
        : {}),
    },

    // Swap elements, not components, in drawerContent: expo-router/drawer
    // calls this as a plain function inside the Drawer's own fiber, and
    // NavRail / NavSidebar call different hooks than CustomDrawer.
    // Passing `isRail ? NavRail : CustomDrawer` would swap which function
    // fills those hook slots without remounting, which is a hook-order
    // violation the moment the shell flips at runtime (dev theme toggle,
    // web resize across the 768 or 1280 breakpoint). Rendering elements
    // lets React key off the differing component type and remount cleanly
    // instead.
    drawerContent: (props: DrawerContentComponentProps) =>
      isSidebar ? (
        <NavSidebar {...props} />
      ) : isRail ? (
        <NavRail {...props} />
      ) : (
        <CustomDrawer {...props} />
      ),
  };
}
