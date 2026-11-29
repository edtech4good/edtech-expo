import { Images } from '@/assets';
import { useEffect } from 'react';
import { Image, useWindowDimensions } from 'react-native';
import { DECORATIVE_IMAGE } from './ui/a11yHidden';

export default function DefaultBackgroundImage() {
  const { width } = useWindowDimensions();

  useEffect(() => {}, [width]);

  return (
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
  );
}
