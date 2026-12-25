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
import SizedBox from './layouts/SizedBox';
import { Images as LearningImages } from '@/assets';
import { Images } from '@/assets_edtech';
import { router, usePathname } from 'expo-router';
import {
  useAuth,
  useDesign,
  useFont,
  useSyncContent,
  useTypeRole,
} from '@/services';
import { useTranslation } from 'react-i18next';
import {
  drawerNavItems,
  isNavItemCurrent,
  NavItem,
} from '@/constants/NavItems';
import useConfirmedLogout from './ui/LogoutConfirm';
import { cardLabel } from './cardLabel';
import { DECORATIVE_IMAGE, HIDE_FROM_SCREEN_READERS } from './ui/a11yHidden';

// Learners reach this drawer in the kids design only; teachers in both
// designs. It returns an element because teacher/_layout.tsx calls it as a
// plain function, and the menu's hooks need a component of their own.
export default function CustomDrawer(props: DrawerContentComponentProps) {
  return <KidsDrawer {...props} />;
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
      // What a web screen reader is told.
      {...(current ? ({ 'aria-current': 'page' } as object) : null)}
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

/**
 * What keeps a closed menu out of reach. In the native apps it is only parked
 * off screen, so without this the screen reader still walks into it; on the web
 * the drawer does not display a closed menu at all, and this hides it too.
 */
function closedMenuProps(closed: boolean) {
  if (Platform.OS === 'web')
    return {
      style: {
        flex: 1,
        visibility: closed ? 'hidden' : 'visible',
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
  const { isCorporate } = useDesign();
  const { downloadContentFromRpi } = useSyncContent();
  const { requestLogout, logoutDialog } = useConfirmedLogout();
  const pathname = usePathname();
  const closed = useDrawerStatus() === 'closed';
  const nameType = useTypeRole('cardTitle');
  const idType = useTypeRole('body');
  const nameFont = useFont('bold');
  const idFont = useFont('semi');

  const items = drawerNavItems(profile?.schooluserrole);
  const isLearner = profile?.schooluserrole === 4;
  const idLabel = isLearner
    ? 'screen.profile.studentIdLabel'
    : 'screen.profile.teacherIdLabel';
  const name = [profile?.studentfirstname, profile?.studentlastname]
    .filter(Boolean)
    .join(' ');
  const idLine = profile?.schoolusername
    ? `${t(idLabel)}: ${profile.schoolusername}`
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
            {/* The young deer is a kids learner. A teacher keeps the grown one,
                and so does corporate, where this menu is mounted for a learner
                who never opens it. */}
            {isLearner && !isCorporate ? (
              <Image
                {...DECORATIVE_IMAGE}
                source={LearningImages.Profile}
                style={{ width: 128, height: 128 }}
              />
            ) : (
              <Image {...DECORATIVE_IMAGE} source={Images.SampleProfile} />
            )}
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
