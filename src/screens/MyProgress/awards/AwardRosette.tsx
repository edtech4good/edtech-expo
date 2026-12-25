import { HIDE_FROM_SCREEN_READERS } from '@/components/ui/a11yHidden';
import { useFont } from '@/services';
import { Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme } from 'styled-components/native';

// Everything is drawn in a 100 x 100 box and stays inside it: Android cuts off
// what sticks out. The middle of the rosette is at 50, 45.
const MIDDLE = 45;
/** Half the width of the white plate that carries the number. */
const PLATE = 29;
const EARS = [23, 77];
const EAR_Y = 16;

/** Twelve round petals in one line. */
const PETALS =
  'M41.33 12.64A8.84 8.84 0 0 1 58.67 12.64A8.84 8.84 0 0 1 73.69 21.31A8.84 8.84 0 0 1 82.36 36.33A8.84 8.84 0 0 1 82.36 53.67A8.84 8.84 0 0 1 73.69 68.69A8.84 8.84 0 0 1 58.67 77.36A8.84 8.84 0 0 1 41.33 77.36A8.84 8.84 0 0 1 26.31 68.69A8.84 8.84 0 0 1 17.64 53.67A8.84 8.84 0 0 1 17.64 36.33A8.84 8.84 0 0 1 26.31 21.31A8.84 8.84 0 0 1 41.33 12.64Z';
const RIBBONS =
  'M32 72L18 96L32 92L40 99L51 76ZM68 72L82 96L68 92L60 99L49 76Z';
/** The head and its two ears in one line, for an award still to come. */
const OUTLINE =
  'M81.71 25.94A37 37 0 1 1 18.29 25.94A11 11 0 1 1 33.25 12.01A37 37 0 0 1 66.75 12.01A11 11 0 1 1 81.71 25.94Z';

/**
 * The award of the kids design: a rosette with the round ears of a cub, in the
 * programme's colour, with the module's number in the middle.
 *
 * - Earned: petals, ears and two ribbons.
 * - New: the same with confetti around it.
 * - Not earned yet: only the outline of the head, dashed, with nothing in it.
 *   No ribbons and no colour, so the states differ in shape as well.
 *
 * It is a picture: the row or screen around it says the same in words, so
 * screen readers skip it, and the number keeps its size when the learner makes
 * text larger (it would outgrow the rosette).
 */
export default function AwardRosette({
  number,
  earned,
  isNew = false,
  color,
  size = 44,
}: {
  /** The module's number; 0 shows no number. */
  number: number;
  earned: boolean;
  /** Earned, and not seen before. */
  isNew?: boolean;
  /** The programme's colour, at least 3:1 on the surface. */
  color: string;
  size?: number;
}) {
  const { colors } = useTheme();
  const font = useFont('bold', 'display');
  const unit = size / 100;
  const plate = 2 * PLATE * unit;
  const confetti: Array<[x: number, y: number, r: number, fill: string]> = [
    [4.5, 33, 3.6, colors.warning],
    [95.5, 33, 3.6, colors.cards[1].highlight],
    [5, 60, 3.2, colors.success],
    [95, 60, 3.2, colors.warning],
    [9, 80, 3.8, colors.cards[1].highlight],
    [91, 80, 3.8, colors.cards[2].highlight],
  ];

  return (
    <View
      {...HIDE_FROM_SCREEN_READERS}
      accessible={false}
      style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        {earned ? (
          <>
            <Path d={RIBBONS} fill={color} />
            <Path d={RIBBONS} fill="#000000" fillOpacity={0.28} />
            {EARS.map(x => (
              <Circle key={x} cx={x} cy={EAR_Y} r={12.5} fill={color} />
            ))}
            {EARS.map(x => (
              <Circle
                key={x}
                cx={x}
                cy={EAR_Y}
                r={6}
                fill={colors.surface}
                fillOpacity={0.6}
              />
            ))}
            <Path d={PETALS} fill={color} />
            <Circle cx={50} cy={MIDDLE} r={PLATE} fill={colors.surface} />
            {isNew &&
              confetti.map(([x, y, r, fill]) => (
                <Circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={fill} />
              ))}
          </>
        ) : (
          <Path
            d={OUTLINE}
            fill={colors.surface}
            stroke={colors.outline}
            strokeWidth={4}
            strokeLinejoin="round"
            strokeDasharray="8,5.5"
          />
        )}
      </Svg>
      {number > 0 && (
        <Text
          allowFontScaling={false}
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: (MIDDLE - PLATE) * unit,
            textAlign: 'center',
            textAlignVertical: 'center',
            includeFontPadding: false,
            fontFamily: font,
            // Two digits a little smaller, so that they keep clear of the edge.
            fontSize: (number > 9 ? 33 : 38) * unit,
            lineHeight: plate,
            color: earned ? colors.onSurface : colors.onSurfaceVariant,
          }}>
          {number}
        </Text>
      )}
    </View>
  );
}
