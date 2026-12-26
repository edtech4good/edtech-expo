import { ReactNode } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { useTheme } from 'styled-components/native';

/** A card of a page: surface, the theme's card corners and a divider edge. */
export default function PageCard({
  children,
  padding,
  style,
}: {
  children: ReactNode;
  padding: number;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: theme.colors.surface,
          borderRadius: theme.radii.card,
          borderWidth: 1,
          borderColor: theme.colors.divider,
          padding,
        },
        style,
      ]}>
      {children}
    </View>
  );
}
