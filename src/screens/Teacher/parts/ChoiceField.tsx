import { MaterialIcons } from '@expo/vector-icons';
import { forwardRef } from 'react';
import { Pressable, Text, View } from 'react-native';

import { HIDE_FROM_SCREEN_READERS } from '@/components/ui/a11yHidden';
import usePageText from '@/components/ui/usePageText';
import { useDesign } from '@/services';

import { useSmallSize } from './sizes';

export interface ChoiceFieldProps {
  /** `field`: a box. `compact`: the chosen name with a small arrow, on a line. */
  variant: 'field' | 'compact';
  /** A word shown before the value ("Module"). */
  label?: string;
  value: string;
  /** The language of the value when it is content. */
  valueLanguage?: string;
  /** The control's spoken name ("Class, Class 1A"). */
  spoken: string;
  /** Whether its dialog is open. */
  open: boolean;
  /** Without it there is nothing to choose: the value is plain text. */
  onPress?: () => void;
  testID?: string;
}

/** What opens a ChoiceDialog, showing what is chosen. */
const ChoiceField = forwardRef<View, ChoiceFieldProps>(function ChoiceField(
  { variant, label, value, valueLanguage, spoken, open, onPress, testID },
  ref,
) {
  const { text: valueText } = usePageText(valueLanguage);
  const { text, theme } = usePageText();
  const { isCorporate } = useDesign();
  const small = useSmallSize();
  const field = variant === 'field';

  const words = (
    <>
      {!!label && (
        <Text style={text('body', 'normal', small, theme.colors.onSurfaceVariant, 18)}>
          {label}
        </Text>
      )}
      <Text
        style={[
          valueText('body', 'semi', 15, theme.colors.onBackground, 21),
          { flexShrink: 1, flexGrow: field ? 1 : 0 },
        ]}>
        {value}
      </Text>
    </>
  );
  const layout = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
  } as const;

  if (!onPress) {
    return (
      <View testID={testID} style={layout}>
        {words}
      </View>
    );
  }
  return (
    <Pressable
      ref={ref}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={spoken}
      accessibilityState={{ expanded: open }}
      aria-expanded={open}
      onPress={onPress}
      style={[
        layout,
        field
          ? {
              minHeight: 52,
              paddingHorizontal: 14,
              paddingVertical: 6,
              borderWidth: 1.5,
              borderColor: isCorporate ? theme.colors.outline : theme.colors.onSurfaceVariant,
              borderRadius: theme.radii.input,
              backgroundColor: theme.colors.surface,
            }
          : { alignSelf: 'flex-start', flexShrink: 1 },
      ]}>
      {words}
      <MaterialIcons
        {...HIDE_FROM_SCREEN_READERS}
        name="keyboard-arrow-down"
        size={24}
        color={theme.colors.onBackground}
      />
    </Pressable>
  );
});

export default ChoiceField;
