import { MaterialIcons } from '@expo/vector-icons';
import {
  DrawerContentComponentProps,
  DrawerContentScrollView,
  useDrawerStatus,
} from '@react-navigation/drawer';
import {
  Image,
  Platform,
  Pressable,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { useTheme } from 'styled-components/native';
import BaseButton from './buttons/BaseButton';
import SizedBox from './layouts/SizedBox';
import Column from './layouts/Column';
import { Images } from '@/assets_edtech';
import H5 from './texts/H5';
import H4 from './texts/H4';
import H6 from './texts/H6';
import { router, usePathname } from 'expo-router';
import {
  useAuth,
  useDesign,
  useFont,
  useSyncContent,
  useTypeRole,
} from '@/services';
import { useTranslation } from 'react-i18next';
import { useMemo } from 'react';
import _ from 'lodash';
import {
  isNavItemCurrent,
  kidsStudentNavItems,
  NavItem,
  studentNavItems,
  teacherNavItems,
} from '@/constants/NavItems';
import useConfirmedLogout from './ui/LogoutConfirm';
import { cardLabel } from './cardLabel';
import { DECORATIVE_IMAGE, HIDE_FROM_SCREEN_READERS } from './ui/a11yHidden';

interface DrawerItemProps {
  title: string;
  icon: string;
  url?: string;
  index?: number;
  onPress?: () => void;
}

export default function CustomDrawer(props: DrawerContentComponentProps) {
  const { isCorporate } = useDesign();
  // Learners only reach this drawer in the kids design; corporate teachers
  // have it too.
  return isCorporate ? (
    <CorporateDrawer {...props} />
  ) : (
    <KidsDrawer {...props} />
  );
}

function KidsDrawerRow({
  item,
  label,
  current,
  onPress,
}: {
  item: Pick<NavItem, 'icon'>;
  label: string;
  current?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const type = useTypeRole('cardTitle');
  const boldFont = useFont('bold');
  const semiFont = useFont('semi');
  const color = current
    ? theme.colors.onSurface
    : theme.colors.onSurfaceVariant;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      // The logout row is not a page, so it has no selected state.
      accessibilityState={
        current === undefined ? undefined : { selected: current }
      }
      aria-selected={current}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: theme.layouts.defaultComponentSize,
        paddingHorizontal: theme.layouts.xlarge,
        paddingVertical: theme.layouts.pageVerticalPadding,
        gap: theme.layouts.large,
        backgroundColor: current ? theme.colors.primaryLight : 'transparent',
        // The bar is there on every row, so the text does not shift.
        borderLeftWidth: 4,
        borderLeftColor: current ? theme.colors.primary : 'transparent',
      }}>
      <View {...HIDE_FROM_SCREEN_READERS}>
        <MaterialIcons
          name={item.icon as keyof typeof MaterialIcons.glyphMap}
          size={theme.fontSizes.h4}
          color={color}
        />
      </View>
      <Text
        style={{
          flex: 1,
          fontFamily: current ? boldFont : semiFont,
          fontSize: type.fontSize,
          lineHeight: type.lineHeight,
          color,
        }}>
        {label}
      </Text>
    </Pressable>
  );
}

// The menu's closing slide takes about this long.
const DRAWER_CLOSE_MS = 300;

/**
 * What keeps a closed menu out of reach: it is only parked off screen, so
 * without this the keyboard (web) and the screen reader still walk into it.
 * On the web it is hidden after the closing slide and shown at once on opening.
 */
function closedMenuProps(closed: boolean) {
  if (Platform.OS === 'web')
    return {
      style: {
        flex: 1,
        visibility: closed ? 'hidden' : 'visible',
        transitionProperty: 'visibility',
        transitionDuration: '0s',
        transitionDelay: closed ? `${DRAWER_CLOSE_MS}ms` : '0s',
      } as unknown as ViewStyle,
    };
  return {
    style: { flex: 1 },
    importantForAccessibility: closed
      ? ('no-hide-descendants' as const)
      : ('auto' as const),
    accessibilityElementsHidden: closed,
  };
}

function KidsDrawer(_props: DrawerContentComponentProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { profile } = useAuth();
  const { downloadContentFromRpi } = useSyncContent();
  const { requestLogout, logoutDialog } = useConfirmedLogout();
  const pathname = usePathname();
  const closed = useDrawerStatus() === 'closed';
  const nameType = useTypeRole('cardTitle');
  const idType = useTypeRole('body');
  const nameFont = useFont('bold');
  const idFont = useFont('semi');

  const items =
    profile?.schooluserrole === 4 ? kidsStudentNavItems : teacherNavItems;
  const name = [profile?.studentfirstname, profile?.studentlastname]
    .filter(Boolean)
    .join(' ');
  const idLine = profile?.schoolusername
    ? `${t('screen.profile.studentIdLabel')}: ${profile.schoolusername}`
    : '';

  return (
    <>
      <View testID="kids-menu" {...closedMenuProps(closed)}>
        <DrawerContentScrollView>
          <View
            accessible
            accessibilityLabel={cardLabel(name, idLine)}
            style={{
              backgroundColor: theme.colors.primaryLight,
              alignItems: 'center',
              paddingVertical: theme.layouts.xlarge,
              paddingHorizontal: theme.layouts.large,
              gap: theme.layouts.small,
            }}>
            <Image {...DECORATIVE_IMAGE} source={Images.SampleProfile} />
            {name ? (
              <Text
                style={{
                  alignSelf: 'stretch',
                  textAlign: 'center',
                  fontFamily: nameFont,
                  fontSize: nameType.fontSize,
                  lineHeight: nameType.lineHeight,
                  color: theme.colors.onSurface,
                }}>
                {name}
              </Text>
            ) : null}
            {idLine ? (
              <Text
                style={{
                  alignSelf: 'stretch',
                  textAlign: 'center',
                  fontFamily: idFont,
                  fontSize: idType.fontSize,
                  lineHeight: idType.lineHeight,
                  color: theme.colors.onSurfaceVariant,
                }}>
                {idLine}
              </Text>
            ) : null}
          </View>
          <SizedBox.Large height />
          {items.map(item => (
            <KidsDrawerRow
              key={item.title}
              item={item}
              label={t(item.title)}
              current={isNavItemCurrent(item, pathname)}
              onPress={() => {
                if (item.route.includes('downloadRpi')) downloadContentFromRpi();
                else router.navigate(item.route);
              }}
            />
          ))}
          <KidsDrawerRow
            item={{ icon: 'logout' }}
            label={t('drawer.logout')}
            onPress={requestLogout}
          />
        </DrawerContentScrollView>
      </View>
      {logoutDialog}
    </>
  );
}

function CorporateDrawer(props: DrawerContentComponentProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { profile, logout } = useAuth();
  const { downloadContentFromRpi } = useSyncContent();

  const drawerContentList = useMemo(
    () =>
      profile?.schooluserrole === 4
        ? studentNavItems
        : teacherNavItems,
    [profile],
  );

  const handleDrawerPress = (url: string) => {
    if (url.includes('downloadRpi')) {
      downloadContentFromRpi();
    } else router.navigate(url);
  };

  const handleLogOut = () => {
    // router.replace('/login');
    logout();
  };

  const renderDrawerItem = ({
    icon,
    title,
    url,
    index,
    onPress,
  }: DrawerItemProps) => {
    return (
      <BaseButton
        key={title}
        paddingHorizontal={theme.layouts.pageHorizontalPadding}
        paddingVertical={theme.layouts.pageVerticalPadding}
        justifyContent="flex-start"
        alignItems="center"
        // style={drawerItemAdditionalStyle}
        style={{
          minHeight: theme.layouts.defaultComponentSize,
        }}
        onPress={onPress}>
        <SizedBox.Large width />
        <MaterialIcons
          name={icon}
          size={theme.fontSizes.h4}
          color={theme.colors.onSurfaceVariant}
        />
        <SizedBox.Large width />
        <H5
          color={theme.colors.onSurfaceVariant}
          fontWeight="semi"
          textVerticalAlign="bottom">
          {title}
        </H5>
      </BaseButton>
    );
  };

  const renderDrawerContentList = () => {
    return _.map(drawerContentList, dcl =>
      renderDrawerItem({
        icon: dcl.icon,
        title: t(`${dcl.title}`),
        url: dcl.url,
        onPress: () => handleDrawerPress(dcl.route),
      }),
    );
  };

  const renderProfile = () => {
    return (
      <Column
        backgroundColor={theme.colors.primaryLight}
        justifyContent="center"
        alignItems="center"
        paddingTop={theme.layouts.large}
        paddingBottom={theme.layouts.large}>
        <SizedBox.Large height />
        <Image source={Images.SampleProfile} />
        <SizedBox.Large height />
        <H4 color={theme.colors.onSurface} fontWeight="bold">
          {`${profile?.studentfirstname} ${profile?.studentlastname}`}
        </H4>
        <H6 color={theme.colors.onSurfaceVariant} fontWeight="semi">
          {`${t('screen.profile.studentIdLabel')}: ${profile?.schoolusername}`}
        </H6>
        <SizedBox.Large height />
      </Column>
    );
  };

  return (
    <DrawerContentScrollView>
      {renderProfile()}
      <SizedBox.Large height />
      {/* {renderDrawerItem({
        title: t('drawer.home'),
        icon: 'home',
        url: '/home/courses',
        onPress: () => handleDrawerPress('/home/subjects'),
      })}
      {renderDrawerItem({
        title: t('drawer.profile'),
        icon: 'account-circle',
        url: '/dashboard',
        onPress: () => handleDrawerPress('/profile'),
      })} */}
      {renderDrawerContentList()}
      {renderDrawerItem({
        title: t('drawer.logout'),
        icon: 'logout',
        url: '/login',
        onPress: handleLogOut,
      })}
    </DrawerContentScrollView>
  );
}
