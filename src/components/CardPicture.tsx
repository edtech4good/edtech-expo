import { Image as UploadedImage } from 'expo-image';
import { useState } from 'react';
import { Image, ImageSourcePropType, StyleSheet, View } from 'react-native';
import { useTheme } from 'styled-components/native';
import { DECORATIVE_IMAGE } from './ui/a11yHidden';

interface Props {
  /** The app's own picture, drawn from the start. */
  picture: ImageSourcePropType;
  width: number;
  height: number;
  /** Where the school's picture for this card is, if it uploaded one. */
  uploaded?: string | null;
  /** Gives the school's picture the whole width of the card, not only `width`. */
  wide?: boolean;
}

/**
 * The picture on a kids card. The app's own is there at once. The one the
 * school uploaded takes its place when it has loaded, and fills the same room,
 * so the card never moves. When there is none, or it fails or is slow, the
 * app's own stays: no gap, no spinner, no broken image.
 */
export default function CardPicture(props: Props) {
  // A list may give this card to another item: that one starts from the app's
  // own picture again.
  return <PictureOfOneItem key={props.uploaded} {...props} />;
}

function PictureOfOneItem({
  picture,
  width,
  height,
  uploaded,
  wide = false,
}: Props) {
  const theme = useTheme();
  const [hasLoaded, setHasLoaded] = useState(false);

  return (
    <View
      style={{ width: wide ? '100%' : width, height, alignItems: 'center' }}>
      {!hasLoaded && (
        <Image
          {...DECORATIVE_IMAGE}
          source={picture}
          resizeMethod="resize"
          resizeMode="contain"
          style={{ width, height }}
        />
      )}
      {!!uploaded && (
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              borderRadius: theme.radii.imageWell,
              overflow: 'hidden',
              opacity: hasLoaded ? 1 : 0,
            },
          ]}>
          <UploadedImage
            {...DECORATIVE_IMAGE}
            source={{ uri: uploaded }}
            contentFit="cover"
            style={{ width: '100%', height: '100%' }}
            onLoad={() => setHasLoaded(true)}
          />
        </View>
      )}
    </View>
  );
}
