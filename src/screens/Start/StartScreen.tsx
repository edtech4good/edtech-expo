import { Images } from '@/assets';
import {
  Column,
  Container,
  DefaultBackgroundImage,
  Expanded,
  H2,
  LayoutScrollView,
  SizedBox,
} from '@/components';
import { useDesign } from '@/services';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Image, Platform, Text, View } from 'react-native';
import { useTheme } from 'styled-components/native';
import { DECORATIVE_IMAGE } from '@/components/ui/a11yHidden';

export default function StartScreen({
  fontsLoaded = true,
}: {
  /** False while the app's fonts are still loading. */
  fontsLoaded?: boolean;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { isCorporate } = useDesign();

  if (isCorporate) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: theme.colors.background,
          justifyContent: 'center',
          alignItems: 'center',
        }}>
        <Image
          {...DECORATIVE_IMAGE}
          source={Images.BrandLogo}
          resizeMethod="resize"
          resizeMode="contain"
          style={{
            maxWidth: 240,
            minWidth: 160,
            marginBottom: 24,
          }}
        />
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  // On a phone, a font named before it has loaded can leave the phone's own
  // font kept under that name until the app is started again. So the words name
  // none until the fonts are there.
  const namesFont = fontsLoaded || Platform.OS === 'web';
  const welcome = t('screen.login.welcomeMessage');

  return (
    <LayoutScrollView backgroundColor={theme.colors.surface}>
      <DefaultBackgroundImage />
      <Expanded justifyContent="space-around">
        <Column>
          <Image
            source={Images.BrandLogo}
            resizeMethod="resize"
            resizeMode="contain"
            style={{
              maxWidth: 480,
              minWidth: 256,
            }}
          />
          <SizedBox.Large height />
          <SizedBox.Large height />
          <SizedBox.Large height />
          {namesFont ? (
            <H2 fontWeight="semi" color={theme.colors.primary}>
              {welcome}
            </H2>
          ) : (
            <Text
              style={{
                color: theme.colors.primary,
                fontSize: theme.fontSizes.h2,
                lineHeight: theme.lineHeights.h2,
                alignSelf: 'center',
                textAlign: 'center',
                textAlignVertical: 'center',
              }}>
              {welcome}
            </Text>
          )}
        </Column>
        <Image
          source={Images.CharacterGroup}
          resizeMethod="resize"
          resizeMode="contain"
          style={{
            maxWidth: 512,
            minWidth: 256,
            height: 310,
          }}
        />
        {/* <Icons.AnimalGroup /> */}
      </Expanded>
    </LayoutScrollView>
  );
}
