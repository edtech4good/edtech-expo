import { Images } from '@/assets';
import { Image, View, useWindowDimensions } from 'react-native';
import { DECORATIVE_IMAGE } from './ui/a11yHidden';

export default function DefaultBackgroundImage() {
  const { width } = useWindowDimensions();

  // The picture is 800 tall and anchored to the bottom of its box. Clipping it to
  // a box that fills the parent keeps it from spilling upward over the header and
  // an offline banner.
  return (
    <View
      style={{
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        overflow: 'hidden',
      }}>
      <Image
        {...DECORATIVE_IMAGE}
        source={Images.DefaultBackground}
        resizeMethod="resize"
        resizeMode="stretch"
        width={width}
        style={{
          width,
          maxHeight: 800,
          position: 'absolute',
          bottom: 0,
        }}
      />
    </View>
  );
}
