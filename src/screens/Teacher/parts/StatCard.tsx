import { Children, ReactNode, useState } from 'react';
import { StyleProp, Text, useWindowDimensions, View, ViewStyle } from 'react-native';

import PageCard from '@/components/ui/PageCard';
import usePageText from '@/components/ui/usePageText';

import { useSmallSize } from './sizes';
import Spoken from './Spoken';

/** A number with what it counts, read as one sentence. */
export default function StatCard({
  value,
  label,
  spoken,
  style,
  testID,
}: {
  value: string;
  label: string;
  /** Left out: "value label". */
  spoken?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { text, theme } = usePageText();
  const small = useSmallSize();
  return (
    // It fills its cell, so that cards side by side are of one height.
    <PageCard padding={12} style={[{ flexGrow: 1 }, style]}>
      <Spoken testID={testID} sentence={spoken ?? `${value} ${label}`}>
        <Text style={text('display', 'bold', 26, theme.colors.onBackground, 30)}>{value}</Text>
        <Text style={text('body', 'normal', small, theme.colors.onSurfaceVariant, 18)}>
          {label}
        </Text>
      </Spoken>
    </PageCard>
  );
}

const GAP = 10;
/** A card narrower than this cannot hold its words. */
const MIN_CARD = 96;

/**
 * Cards side by side; one under another when each would be narrower than 96,
 * or when the system's text is enlarged.
 */
export function StatRow({ children, testID }: { children: ReactNode; testID?: string }) {
  const [width, setWidth] = useState(0);
  const { fontScale } = useWindowDimensions();
  const cards = Children.toArray(children);
  const narrow = width > 0 && (width - GAP * (cards.length - 1)) / cards.length < MIN_CARD;
  const stacked = narrow || (fontScale ?? 1) > 1;
  return (
    <View
      testID={testID}
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
      style={{ flexDirection: stacked ? 'column' : 'row', alignItems: 'stretch', gap: GAP }}>
      {cards.map((card, index) => (
        <View key={index} style={stacked ? undefined : { flex: 1, minWidth: 0 }}>
          {card}
        </View>
      ))}
    </View>
  );
}
