import { ReactNode } from 'react';
import { View } from 'react-native';

import { usePageFrame } from '../parts';

/**
 * The class chooser and the three numbers: one under the other on a phone,
 * side by side on a wide window. One shape for both, so that the chooser stays
 * the same node, and for the page that loads, so that nothing moves.
 */
export default function TopRow({
  chooser,
  numbers,
}: {
  chooser: ReactNode;
  numbers?: ReactNode;
}) {
  const { wide } = usePageFrame();
  return (
    <View
      style={{
        flexDirection: wide ? 'row' : 'column',
        flexWrap: wide ? 'wrap' : 'nowrap',
        alignItems: 'stretch',
        gap: wide ? 16 : 14,
      }}>
      <View style={wide ? { width: 250, maxWidth: '100%', justifyContent: 'center' } : undefined}>
        {chooser}
      </View>
      {numbers ? (
        <View style={wide ? { flexGrow: 1, flexShrink: 1, flexBasis: 320 } : undefined}>
          {numbers}
        </View>
      ) : null}
    </View>
  );
}
