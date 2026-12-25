import { useDesign, useFont } from '@/services';
import { Text, View } from 'react-native';
import Svg, { Circle, Polygon } from 'react-native-svg';
import { useTheme } from 'styled-components/native';

// Kids ring widths, in the 100 x 100 box: 8% of the size, thinner when the
// award is not earned.
const RING = 8;
const RING_UNEARNED = 4;

/**
 * PLACEHOLDER artwork carrying the module number, in the programme's colour:
 * a hexagon in corporate, a white disc with a thick ring in kids. Outlined and
 * dashed when the award is not earned. It is
 * a picture only (the row or screen around it carries the meaning), so it is
 * hidden from assistive tech. Replace when real badge art exists.
 */
export function useBadgeColor(groupIndex: number): string {
  const theme = useTheme();
  const { isCorporate } = useDesign();
  const palette = [
    theme.colors.primary,
    theme.colors.cards[3].highlight,
    theme.colors.lessonChip,
    theme.colors.successText,
    // Kids `secondary` is the same purple as the second colour above.
    isCorporate ? theme.colors.secondary : theme.colors.warningText,
  ];
  return palette[Math.abs(groupIndex) % palette.length];
}

export default function AwardBadge({
  number,
  earned,
  color,
  size = 44,
}: {
  /** The level number; 0 shows no number. */
  number: number;
  earned: boolean;
  color: string;
  size?: number;
}) {
  const theme = useTheme();
  const { isCorporate } = useDesign();
  const font = useFont('bold', 'display');
  const numberColor = isCorporate
    ? earned
      ? theme.colors.onPrimary
      : theme.colors.secondary
    : earned
    ? theme.colors.onSurface
    : theme.colors.onSurfaceVariant;
  // Pointy-top hexagon in a 100 x 100 box.
  const points = '50,4 92,27 92,73 50,96 8,73 8,27';
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      aria-hidden
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        {!isCorporate ? (
          <Circle
            cx={50}
            cy={50}
            r={50 - (earned ? RING : RING_UNEARNED) / 2}
            fill={theme.colors.surface}
            stroke={earned ? color : theme.colors.outline}
            strokeWidth={earned ? RING : RING_UNEARNED}
            strokeDasharray={earned ? undefined : '9,7'}
          />
        ) : earned ? (
          <Polygon points={points} fill={color} />
        ) : (
          <Polygon
            points={points}
            fill="none"
            stroke={theme.colors.secondaryLight}
            strokeWidth={5}
            strokeDasharray="9,7"
          />
        )}
      </Svg>
      {number > 0 && (
        <Text
          style={{
            position: 'absolute',
            fontFamily: font,
            fontSize: size * 0.4,
            color: numberColor,
          }}>
          {number}
        </Text>
      )}
    </View>
  );
}
