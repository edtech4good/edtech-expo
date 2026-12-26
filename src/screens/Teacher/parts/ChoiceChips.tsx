import { Platform, Pressable, Text, View } from 'react-native';

import { spaceKey } from '@/components/ui/spaceKey';
import usePageText from '@/components/ui/usePageText';
import { useDesign } from '@/services';

import { useTextSize } from './sizes';

function ChipLabel({
  label,
  language,
  size,
  color,
}: {
  label: string;
  language?: string;
  size: number;
  color: string;
}) {
  const { text } = usePageText(language);
  return <Text style={text('body', 'semi', size, color, 18)}>{label}</Text>;
}

// The chip is 36 high in a target of 48. The target reaches this far above and
// below it, and SIDE to each side (half the gap between two chips); the same
// negative margins keep every chip and everything around the row in its place.
const RIM = 6;
const SIDE = 4;

/**
 * A row of choices of which one is always chosen (how to sort, which results
 * to show): radio buttons in a named group. The chosen one has a tint and a
 * thicker, coloured edge.
 */
export default function ChoiceChips<T extends string>({
  label,
  options,
  value,
  onChange,
  testID,
}: {
  /** The group's spoken name ("Sort by"). */
  label: string;
  /** `labelLanguage`: the language of a label that is content (a quiz's name). */
  options: ReadonlyArray<{ id: T; label: string; labelLanguage?: string }>;
  value: T;
  onChange: (id: T) => void;
  testID?: string;
}) {
  const { theme } = usePageText();
  const { isCorporate } = useDesign();
  const size = useTextSize(13);
  const radius = isCorporate ? theme.radii.pill : theme.radii.card;
  return (
    <View
      testID={testID}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      // Rows of targets touch, so that rows of chips are 12 apart.
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        columnGap: 8,
        rowGap: 0,
        marginVertical: -RIM,
      }}>
      {options.map(option => {
        const chosen = option.id === value;
        const edge = chosen ? 2 : 1.5;
        const color = !chosen
          ? theme.colors.onBackground
          : isCorporate
            ? theme.colors.onBackground
            : theme.colors.selectionText;
        return (
          <Pressable
            key={option.id}
            testID={testID ? `${testID}-${option.id}` : undefined}
            accessibilityRole="radio"
            accessibilityState={{ checked: chosen }}
            // What a web screen reader is told.
            aria-checked={chosen}
            accessibilityLabel={option.label}
            onPress={() => onChange(option.id)}
            {...spaceKey(() => onChange(option.id))}
            style={{
              minHeight: 48,
              // On the web a long label wraps only when the button has a limit.
              maxWidth: '100%',
              justifyContent: 'center',
              paddingVertical: RIM,
              paddingHorizontal: SIDE,
              marginHorizontal: -SIDE,
              borderRadius: radius,
              // The keyboard's focus ring, drawn at the chip and not the target.
              ...(Platform.OS === 'web' ? ({ outlineOffset: -SIDE } as object) : null),
            }}>
            <View
              style={{
                minHeight: 36,
                justifyContent: 'center',
                // The same size chosen or not, whatever the edge.
                paddingHorizontal: 12.5 - edge,
                paddingVertical: 4 - edge,
                borderRadius: radius,
                borderWidth: edge,
                borderColor: chosen
                  ? isCorporate
                    ? theme.colors.selectionText
                    : theme.colors.primary
                  : isCorporate
                    ? theme.colors.outline
                    : theme.colors.placeholder,
                backgroundColor: chosen
                  ? isCorporate
                    ? theme.colors.cards[2].primary
                    : theme.colors.primaryLight
                  : theme.colors.surface,
              }}>
              <ChipLabel
                label={option.label}
                language={option.labelLanguage}
                size={size}
                color={color}
              />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
