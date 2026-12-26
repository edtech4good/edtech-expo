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
import { getDefaultHeaderHeight } from '@react-navigation/elements';
import { useTranslation } from 'react-i18next';
import { Platform, Text, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from 'styled-components/native';
import { useBarTextScale, useHeaderTitleSize } from './barText';
import { useHeaderTitleMaxWidth } from './headerTitleWidth';
import { INK_BELOW_MIDDLE, khmerRoom, NORMAL_LINE } from './khmerRoom';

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
const TAB_BAR_LABEL_FONT_SIZE = 10;
// The navigator's own bar height.
const TAB_BAR_DEFAULT_HEIGHT = 49;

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
  const window = useWindowDimensions();
  // With larger system text the bars' texts are sized here, up to a limit, and
  // the bars grow by what the texts need.
  const scale = useBarTextScale();
  const grown = scale > 1;
  const titleMaxWidth = useHeaderTitleMaxWidth();

  // Titles and tab labels are one-line texts: in Khmer they get room below for
  // the lowest signs.
  const titleSize = useHeaderTitleSize(isKhmer);
  const headerTitleStyle = {
    fontFamily: font,
    color: theme.colors.customHeaderTitle,
    ...titleSize,
  };

  // The header grows by what a Khmer title needs in either language: a page's
  // own title may be a Khmer name while the app is in English.
  const headerGrowth = Math.ceil(
    2 * INK_BELOW_MIDDLE * theme.fontSizes.h4 * (scale - 1),
  );
  // Below a Dynamic Island the header counts a little less than the inset.
  const statusBar =
    Platform.OS === 'ios' && insets.top > 50 ? insets.top - 5 : insets.top;
  const appBarStyle = {
    backgroundColor: theme.colors.customAppBar,
    ...(grown
      ? {
          height:
            getDefaultHeaderHeight(window, false, statusBar) + headerGrowth,
        }
      : {}),
  };

  const labelSize =
    (isKhmer ? TAB_BAR_LABEL_FONT_SIZE_KM : TAB_BAR_LABEL_FONT_SIZE) * scale;
  const labelLine = TAB_BAR_LABEL_LINE_HEIGHT_KM * scale;
  const tabBarLabelStyle = {
    fontFamily: font,
    fontSize: labelSize,
    ...(isKhmer
      ? {
          lineHeight: labelLine,
          ...khmerRoom(labelSize, labelLine, 1, !grown),
        }
      : {}),
  };
  const labelGrowth = Math.ceil(
    (isKhmer
      ? TAB_BAR_LABEL_LINE_HEIGHT_KM
      : NORMAL_LINE * TAB_BAR_LABEL_FONT_SIZE) *
      (scale - 1),
  );
  // As the navigator counts it.
  const tabBarBottom = Math.max(
    insets.bottom - (Platform.OS === 'ios' ? 4 : 0),
    0,
  );

  // With grown text a label wider than its tab would end in "…": it is drawn
  // here, and shrinks to fit instead, never below its usual size. The navigator
  // hands a label function no style and no font scaling setting.
  const fittedLabel =
    (ownColor?: string) =>
    ({
      color,
      position,
      children,
    }: {
      color: string;
      position: 'beside-icon' | 'below-icon';
      children: string;
    }) =>
      (
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={1 / scale}
          allowFontScaling={false}
          style={[
            { textAlign: 'center' },
            // As the navigator places a label beside its icon.
            position === 'beside-icon' && { marginLeft: 20, marginTop: 3 },
            tabBarLabelStyle,
            { color: ownColor ?? color },
          ]}>
          {children}
        </Text>
      );

  return {
    ...navShell,

    /** The header bar's `headerStyle`, for a screen that shows one. */
    appBarStyle,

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
      ...(grown ? { tabBarLabel: fittedLabel(theme.colors.primary) } : {}),
    }),

    /** The <Tabs> screenOptions. */
    tabScreenOptions: {
      headerShown: false,
      tabBarActiveTintColor: theme.colors.primary,
      tabBarInactiveTintColor: theme.colors.onSurfaceVariant,
      ...(grown
        ? { tabBarAllowFontScaling: false, tabBarLabel: fittedLabel() }
        : {}),
      tabBarStyle: {
        backgroundColor: theme.colors.surface,
        borderTopWidth: 1,
        borderTopColor: theme.colors.divider,
        ...(isKhmer
          ? {
              height: TAB_BAR_BASE_HEIGHT_KM + labelGrowth + insets.bottom,
              paddingTop: TAB_BAR_PADDING_TOP_KM,
              paddingBottom: TAB_BAR_PADDING_BOTTOM_KM + insets.bottom,
            }
          : grown
          ? { height: TAB_BAR_DEFAULT_HEIGHT + labelGrowth + tabBarBottom }
          : {}),
      },
      tabBarLabelStyle,
    },

    /** The header of a page reached from the tab bar. */
    phoneHeaderOptions: {
      headerShown: true,
      headerTitleAlign: 'center' as const,
      headerTitleStyle,
      ...(grown ? { headerTitleAllowFontScaling: false } : {}),
      headerShadowVisible: false,
      headerStyle: appBarStyle,
    },

    /** The <Drawer> screenOptions. */
    drawerScreenOptions: {
      headerTitleAlign: 'center' as const,
      headerTitleStyle,
      ...(grown ? { headerTitleAllowFontScaling: false } : {}),
      // A page's own title style leaves this in place.
      ...(titleMaxWidth !== undefined
        ? { headerTitleContainerStyle: { maxWidth: titleMaxWidth } }
        : {}),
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
