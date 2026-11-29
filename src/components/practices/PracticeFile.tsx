import { File } from '@/models';
import _ from 'lodash';
import Row from '../layouts/Row';
import { Pressable } from 'react-native';
import { Images } from '@/assets';
import { Image } from 'expo-image';
import OptionImage from './OptionImage';
import { useTheme } from 'styled-components/native';
import { useParentLayout, useResource } from '@/services';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

interface Props {
  id: string;
  file: File;
  onPress?: () => void;
  /**
   * The audio button's spoken name. Defaults to "Listen to the question"; the
   * corporate bodies pass a distinct one, because the question's own Listen
   * pill can be on the same screen with that name.
   */
  accessibilityLabel?: string;
}

export default function PracticeFile({
  id,
  file,
  onPress = () => undefined,
  accessibilityLabel,
}: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const parentLayout = useParentLayout();

  if (_.isEmpty(file)) return <Row />;

  // console.log(`${process.env.EXPO_PUBLIC_RESOURCE_URL}/${file.filename}`);

  const imageSource = useResource({ name: file.filename }, [id, file]);

  const imageSize = useMemo(
    () =>
      parentLayout
        ? Math.min(parentLayout.height, parentLayout.width) * 0.9
        : 256,
    [parentLayout],
  );

  if (file.filetype === 6)
    return (
      <OptionImage
        source={imageSource}
        contentFit="contain"
        style={{
          width: imageSize,
          height: imageSize,
          borderRadius: theme.layouts.defaultRadius,
        }}
      />
    );

  // Ceiling of 160 matches today's row-mode size (media pane ~500dp tall);
  // in the stacked phone layout the pane can be as short as ~80-140dp, so
  // shrink to the available space instead of overflowing into neighboring
  // content.
  const audioSize = Math.min(160, imageSize);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? t('kit.audio.listenA11y')}>
      <Image
        source={Images.SoundButton}
        style={{
          width: audioSize,
          height: audioSize,
          borderRadius: audioSize / 2,
          shadowColor: theme.colors.shadow,
          shadowOffset: {
            width: 0,
            height: 0,
          },
          shadowOpacity: 0.25,
          shadowRadius: 15,
        }}
      />
    </Pressable>
  );
}
