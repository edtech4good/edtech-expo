import { useContext } from 'react';
import { DrawerStatusContext } from '@react-navigation/drawer';
import { DrawerActions } from '@react-navigation/native';
import { useNavigation } from 'expo-router';
import { useTranslation } from 'react-i18next';
import IconButton from './IconButton';
import { useTheme } from 'styled-components/native';

import { drawerNavItems } from '@/constants/NavItems';
import { useAppSelector } from '@/redux';
import { getProfile } from '@/redux/slices';
import { useDesign } from '@/services';

// Android's touch-target guideline is 48dp; the icon alone renders smaller.
const MIN_HIT_TARGET = 48;

export default function DrawerButton() {
  const theme = useTheme();
  const { t } = useTranslation();
  const navigation = useNavigation();
  const profile = useAppSelector(getProfile);
  const { isCorporate } = useDesign();
  // Undefined outside a drawer (read through the context, which does not
  // throw there the way useDrawerStatus does).
  const drawerStatus = useContext(DrawerStatusContext);
  const handleToggleDrawer = () => {
    navigation.dispatch(DrawerActions.toggleDrawer());
  };

  const iconSize = theme.fontSizes.h3;
  const slop = Math.max(0, (MIN_HIT_TARGET - iconSize) / 2);

  return (
    <IconButton
      onPress={handleToggleDrawer}
      iconSize={iconSize}
      style={{ marginRight: theme.layouts.large }}
      // There is no reviewed word for "menu": the name says what is inside.
      accessibilityLabel={drawerNavItems(profile?.schooluserrole, isCorporate)
        .map(item => t(item.title))
        .join(', ')}
      accessibilityState={
        drawerStatus === undefined
          ? undefined
          : { expanded: drawerStatus === 'open' }
      }
      aria-expanded={
        drawerStatus === undefined ? undefined : drawerStatus === 'open'
      }
      testID="menu-button"
      hitSlop={{ top: slop, bottom: slop, left: slop, right: slop }}
    />
  );
}
