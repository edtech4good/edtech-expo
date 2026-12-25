import { Drawings, Images } from '@/assets';
import { Image, StyleProp, View, ViewStyle } from 'react-native';
import { HIDE_FROM_SCREEN_READERS } from './a11yHidden';
import type { ContentUnavailableReason } from './ContentUnavailable';

const SIZE = 176;

/**
 * The kids picture on a page with nothing on it, for a child who cannot read
 * the message beside it. Decoration for a screen reader.
 */
export default function EmptyPicture({
  reason,
  testID,
  style,
}: {
  reason: ContentUnavailableReason;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View {...HIDE_FROM_SCREEN_READERS} testID={testID} style={style}>
      {reason === 'needsConnection' ? (
        <Drawings.NeedsConnection width={SIZE} height={SIZE} />
      ) : (
        <Image source={Images.NothingHere} style={{ width: SIZE, height: SIZE }} />
      )}
    </View>
  );
}
