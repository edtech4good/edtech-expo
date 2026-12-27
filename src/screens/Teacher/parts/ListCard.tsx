import { MaterialIcons } from '@expo/vector-icons';
import { Children, isValidElement, ReactNode, Ref } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useTheme } from 'styled-components/native';

import { HIDE_FROM_SCREEN_READERS } from '@/components/ui/a11yHidden';

import Spoken from './Spoken';

/**
 * One row's slice of a card: the card's sides, its corners at the first and
 * last row, and the line between two rows. ListCard uses it; so can a list
 * that draws its rows one at a time (a FlatList of many learners), giving
 * each row its index and the number of rows.
 */
export function ListRowFrame({
  index,
  count,
  children,
}: {
  index: number;
  count: number;
  children: ReactNode;
}) {
  const theme = useTheme();
  const first = index === 0;
  const last = index === count - 1;
  const corner = theme.radii.card;
  return (
    <View
      style={{
        backgroundColor: theme.colors.surface,
        borderColor: theme.colors.divider,
        borderLeftWidth: 1,
        borderRightWidth: 1,
        borderTopWidth: 1,
        borderBottomWidth: last ? 1 : 0,
        borderTopLeftRadius: first ? corner : 0,
        borderTopRightRadius: first ? corner : 0,
        borderBottomLeftRadius: last ? corner : 0,
        borderBottomRightRadius: last ? corner : 0,
        overflow: 'hidden',
      }}>
      {children}
    </View>
  );
}

/** A card of rows parted by a line. Anything false among the children is left out. */
export default function ListCard({
  children,
  testID,
}: {
  children: ReactNode;
  testID?: string;
}) {
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View testID={testID}>
      {rows.map((row, index) => (
        <ListRowFrame key={row.key ?? index} index={index} count={rows.length}>
          {row}
        </ListRowFrame>
      ))}
    </View>
  );
}

export interface ListRowProps {
  /** Everything the row says, as one sentence (components/cardLabel). */
  spoken: string;
  /** Without it the row is not a control. */
  onPress?: () => void;
  /** What a screen reader adds about pressing the row. */
  hint?: string;
  /** The pressable row itself, to give it the focus. */
  rowRef?: Ref<View>;
  /** An avatar, a picture or a number, before the text. */
  leading?: ReactNode;
  /** After the text: a percent, a tag. Where the text would be squeezed, it
   * goes to a line of its own below, at the end of the row. */
  trailing?: ReactNode;
  /** The arrow of a row that leads somewhere; left out, pressable rows have it. */
  arrow?: boolean;
  /** The row's text, laid out in a column that takes what width is left. */
  children: ReactNode;
  testID?: string;
}

const TEXT_MIN = 90;

/** A row of a ListCard. */
export function ListRow({
  spoken,
  onPress,
  hint,
  rowRef,
  leading,
  trailing,
  arrow = !!onPress,
  children,
  testID,
}: ListRowProps) {
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  // The least width of the text before what follows it moves below.
  const textBasis = TEXT_MIN * Math.max(1, fontScale ?? 1);
  const layout = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 14,
  } as const;
  const content = (
    <>
      {leading}
      {trailing ? (
        <View
          style={{
            flex: 1,
            minWidth: 0,
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            columnGap: 12,
            rowGap: 6,
          }}>
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: textBasis, minWidth: 0 }}>
            {children}
          </View>
          <View style={{ marginLeft: 'auto', maxWidth: '100%' }}>{trailing}</View>
        </View>
      ) : (
        <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
      )}
      {arrow && (
        <MaterialIcons
          {...HIDE_FROM_SCREEN_READERS}
          name="chevron-right"
          size={24}
          color={theme.colors.onBackground}
        />
      )}
    </>
  );
  if (!onPress) {
    return (
      <Spoken testID={testID} sentence={spoken} style={layout}>
        {content}
      </Spoken>
    );
  }
  return (
    <Pressable
      ref={rowRef}
      testID={testID}
      accessibilityHint={hint}
      accessibilityRole="button"
      accessibilityLabel={spoken}
      onPress={onPress}
      style={({ pressed }) => [
        layout,
        pressed && { backgroundColor: theme.colors.surfaceVariant },
      ]}>
      {content}
    </Pressable>
  );
}
