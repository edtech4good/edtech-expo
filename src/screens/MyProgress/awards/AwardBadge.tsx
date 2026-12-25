import { useDesign, useFont } from '@/services';
import { Text, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';
import { useTheme } from 'styled-components/native';
import AwardRosette from './AwardRosette';

/**
 * PLACEHOLDER artwork carrying the module number, in the programme's colour:
 * a hexagon in corporate; kids has its own rosette (AwardRosette). Outlined
 * and dashed when the award is not earned. It is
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
  isNew = false,
  color,
  size = 44,
}: {
  /** The level number; 0 shows no number. */
  number: number;
  earned: boolean;
  /** Earned and not seen before: the kids rosette adds confetti. */
  isNew?: boolean;
  color: string;
  size?: number;
}) {
  const theme = useTheme();
  const { isCorporate } = useDesign();
  const font = useFont('bold', 'display');
  if (!isCorporate) return <AwardRosette {...{ number, earned, isNew, color, size }} />;

  const numberColor = earned ? theme.colors.onPrimary : theme.colors.secondary;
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
        {earned ? (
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
