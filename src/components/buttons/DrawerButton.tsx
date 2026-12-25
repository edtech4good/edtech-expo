import { useContext } from 'react';
import { DrawerStatusContext } from '@react-navigation/drawer';
import { DrawerActions } from '@react-navigation/native';
import { useNavigation } from 'expo-router';
import { useTranslation } from 'react-i18next';
import IconButton from './IconButton';
import { useTheme } from 'styled-components/native';

// Android's touch-target guideline is 48dp; the icon alone renders smaller.
const MIN_HIT_TARGET = 48;

export default function DrawerButton() {
  const theme = useTheme();
  const { t } = useTranslation();
  const navigation = useNavigation();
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
      accessibilityLabel={`${t('drawer.home')}, ${t('drawer.profile')}`}
      accessibilityState={
        drawerStatus === undefined
          ? undefined
          : { expanded: drawerStatus === 'open' }
      }
      hitSlop={{ top: slop, bottom: slop, left: slop, right: slop }}
    />
  );
}
