import { scaled } from '@/components/kit/kitScale';
import { useFont } from '@/services';
import hexAlpha from '@/utils/hexAlpha';
import { Pressable, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from 'styled-components/native';

export type QuizOptionState = 'default' | 'selected' | 'correct' | 'incorrect';

export interface QuizOptionProps {
  label: string;
  /** The language `label` is in, when it is not the interface's (bilingual content). */
  labelLanguage?: string;
  state: QuizOptionState;
  onPress?: () => void;
  disabled?: boolean;
  testID?: string;
  /**
   * What the option is to assistive tech. Leave it out for today's
   * behaviour (a radio, with `selected` state). 'radio' or 'checkbox'
   * sets that role and `aria-checked`, as those roles expect: the
   * corporate multiple choice passes 'radio' for single-select and
   * 'checkbox' for multi.
   */
  selectionRole?: 'radio' | 'checkbox';
  /**
   * A short screen: 48 high (still above the 44 touch minimum) with 12
   * vertical padding, instead of 56 and 16.
   */
  dense?: boolean;
  /**
   * The name a screen reader hears, when it is more than `label` (the
   * corporate multiple choice adds "correct" or "incorrect" after Submit).
   * Leave it out and the label is read as today.
   */
  accessibilityLabel?: string;
  /**
   * What the option's sizes are multiplied by (default 1). The rebuilt
   * multiple choice passes the question kit's scale: larger for kids.
   */
  sizeScale?: number;
}

function CheckIcon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 13l4 4L19 7"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function XIcon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6 6l12 12M18 6L6 18"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default function QuizOption({
  label,
  labelLanguage,
  state,
  onPress,
  disabled,
  testID,
  selectionRole,
  dense = false,
  accessibilityLabel,
  sizeScale = 1,
}: QuizOptionProps) {
  const theme = useTheme();
  const fontFamily = useFont('semi', 'body', labelLanguage);
  const px = (n: number) => scaled(n, sizeScale);
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    if (!onPress || disabled) return;
    scale.value = withTiming(0.98, { duration: 100 });
  };

  const handlePressOut = () => {
    if (!onPress || disabled) return;
    scale.value = withTiming(1, { duration: 100 });
  };

  // NOTE: per the design spec, the "selected" state's border deliberately
  // reuses colors.success (not colors.selection) — colors.selection is
  // reserved for the radio ring accent. Implemented literally as specified.
  let backgroundColor = theme.colors.surface;
  let borderColor = theme.colors.divider;
  let borderWidth = 1;

  if (state === 'selected') {
    borderColor = theme.colors.success;
    borderWidth = 2;
  } else if (state === 'correct') {
    backgroundColor = hexAlpha(theme.colors.success, 0.12);
    borderColor = theme.colors.success;
    borderWidth = 2;
  } else if (state === 'incorrect') {
    backgroundColor = hexAlpha(theme.colors.error, 0.12);
    borderColor = theme.colors.error;
    borderWidth = 2;
  }

  const isRinged = state === 'selected' || state === 'correct';
  const showTrailing = state === 'correct' || state === 'incorrect';
  const trailingColor =
    state === 'correct' ? theme.colors.success : theme.colors.error;

  const content = (
    <Animated.View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          // v2.1: min-height, not a fixed height — Khmer labels wrap to
          // more lines than English and must be able to grow the card.
          minHeight: px(dense ? 48 : 56),
          paddingHorizontal: 16,
          paddingVertical: dense ? 12 : 16,
          borderRadius: theme.radii.card,
          backgroundColor,
          borderWidth,
          borderColor,
        },
        animatedStyle,
      ]}>
      <View
        style={{
          width: px(24),
          height: px(24),
          borderRadius: px(24) / 2,
          borderWidth: isRinged ? px(6) : 1.5,
          borderColor: isRinged ? theme.colors.selection : theme.colors.outline,
        }}
      />
      <Text
        style={{
          flex: 1,
          marginLeft: 12,
          fontFamily,
          fontSize: px(15),
          // Selected: teal text per the design, from `selectionText` (4.77:1
          // on white) rather than `selection` (4.14:1, under 4.5 for text).
          color:
            state === 'selected'
              ? theme.colors.selectionText
              : theme.colors.onSurface,
        }}>
        {label}
      </Text>
      {showTrailing && (
        <View
          style={{
            width: px(24),
            height: px(24),
            borderRadius: px(24) / 2,
            marginLeft: 12,
            backgroundColor: trailingColor,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          {state === 'correct' ? (
            <CheckIcon color={theme.colors.onPrimary} size={px(14)} />
          ) : (
            <XIcon color={theme.colors.onPrimary} size={px(14)} />
          )}
        </View>
      )}
    </Animated.View>
  );

  if (!onPress) {
    return (
      <View testID={testID} accessibilityRole="text">
        {content}
      </View>
    );
  }

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      {...(accessibilityLabel ? { accessibilityLabel } : null)}
      {...(selectionRole
        ? {
            role: selectionRole,
            // aria-* rather than accessibilityState: react-native-web
            // drops accessibilityState on a Pressable, so the web never
            // said whether an option was chosen. Every non-default state
            // is a chosen option (marks go only on chosen options), or
            // the right answer when it is shown.
            'aria-checked': state !== 'default',
            'aria-disabled': !!disabled,
          }
        : {
            accessibilityRole: 'radio' as const,
            accessibilityState: {
              selected: state === 'selected' || state === 'correct',
              disabled: !!disabled,
            },
          })}>
      {content}
    </Pressable>
  );
}
