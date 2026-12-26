import { Children, ReactNode, useState } from 'react';
import { StyleProp, Text, useWindowDimensions, View, ViewStyle } from 'react-native';

import { HIDE_FROM_SCREEN_READERS } from '@/components/ui/a11yHidden';
import PageCard from '@/components/ui/PageCard';
import usePageText from '@/components/ui/usePageText';

import { useSmallSize } from './sizes';
import Spoken from './Spoken';

const UNDRAWN = { opacity: 0 } as const;

/** A number with what it counts, read as one sentence. */
export default function StatCard({
  value,
  label,
  spoken,
  style,
  testID,
  placeholder = false,
}: {
  value: string;
  label: string;
  /** Left out: "value label". */
  spoken?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  /**
   * While the number is not there: the same words unread, as grey blocks, so
   * that the card has the size it will have.
   */
  placeholder?: boolean;
}) {
  const { text, theme } = usePageText();
  const small = useSmallSize();
  const valueType = text('display', 'bold', 26, theme.colors.onBackground, 30);
  const labelType = text('body', 'normal', small, theme.colors.onSurfaceVariant, 18);
  if (placeholder) {
    // The words give each block its size. They are not drawn at all: a browser
    // that replaces the page's colours would show a transparent one.
    const grey = (backgroundColor: string) => ({
      backgroundColor,
      borderRadius: 6,
      alignSelf: 'flex-start' as const,
    });
    return (
      <PageCard padding={12} style={[{ flexGrow: 1 }, style]}>
        <View testID={testID} {...HIDE_FROM_SCREEN_READERS}>
          <View style={grey(theme.colors.divider)}>
            <Text style={[valueType, UNDRAWN]}>{value}</Text>
          </View>
          <View style={grey(theme.colors.surfaceVariant)}>
            <Text style={[labelType, UNDRAWN]}>{label}</Text>
          </View>
        </View>
      </PageCard>
    );
  }
  return (
    // It fills its cell, so that cards side by side are of one height.
    <PageCard padding={12} style={[{ flexGrow: 1 }, style]}>
      <Spoken testID={testID} sentence={spoken ?? `${value} ${label}`}>
        <Text style={valueType}>{value}</Text>
        <Text style={labelType}>{label}</Text>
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
