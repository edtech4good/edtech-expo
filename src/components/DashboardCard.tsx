import { Image, Text, useWindowDimensions } from 'react-native';
import { useTheme } from 'styled-components/native';
import { useMemo } from 'react';
import { useFont, useTypeRole } from '@/services';
import Column from './layouts/Column';
import { Icons } from '@/assets_edtech';
import Expanded from './layouts/Expanded';
import { DashboardCardColors } from '@/constants';
import SizedBox from './layouts/SizedBox';
import BaseButton from './buttons/BaseButton';
import { DECORATIVE_IMAGE, HIDE_FROM_SCREEN_READERS } from './ui/a11yHidden';
import { kidsGrid } from './kidsGrid';
import { cardLabel } from './cardLabel';

interface Props {
  themeIndex: number;
  title: string;
  description: string;
  onPress?: () => void;
  /** The language of the title when it is not the interface's own. */
  titleLanguage?: string | null;
  descriptionLanguage?: string | null;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
}

const CARD_HEIGHT = 340;
const PHONE_MIN_CARD_HEIGHT = 280;
/** From this window width the card has its fixed height and large text. */
const WIDE_FROM = 768;

export default function DashboardCard({
  description,
  onPress = () => undefined,
  themeIndex,
  title,
  titleLanguage,
  descriptionLanguage,
  accessibilityLabel,
  accessibilityHint,
  testID,
}: Props) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const gap = theme.layouts.large;
  const { cardWidth } = kidsGrid('dashboard', width, gap);
  const phone = width < WIDE_FROM;

  const titleType = useTypeRole('cardTitle', titleLanguage);
  const bodyType = useTypeRole('body', descriptionLanguage);
  const descriptionFont = useFont('normal', 'body', descriptionLanguage);
  const descriptionType = phone
    ? { fontSize: bodyType.fontSize, lineHeight: bodyType.lineHeight }
    : { fontSize: theme.fontSizes.h6, lineHeight: theme.lineHeights.h6 };

  const { background, image, foreground } = useMemo(
    () => DashboardCardColors[themeIndex],
    [themeIndex],
  );

  const renderBush = () => {
    return (
      <Column
        {...HIDE_FROM_SCREEN_READERS}
        borderRadius={0}
        style={{
          height: 225,
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          flexDirection: 'column',
          justifyContent: 'flex-start',
          alignItems: 'center',
        }}>
        <Icons.Bush fill={foreground} width={cardWidth} />
        <Expanded borderRadius={0} backgroundColor={foreground} />
      </Column>
    );
  };

  return (
    <BaseButton
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        accessibilityLabel ?? cardLabel(title, description)
      }
      accessibilityHint={accessibilityHint}
      testID={testID}
      backgroundColor={background}
      borderRadius={theme.layouts.large}
      justifyContent={phone ? 'flex-start' : 'center'}
      style={{
        flexDirection: 'column',
        width: cardWidth,
        overflow: 'hidden',
        marginLeft: gap,
        marginBottom: gap,
        // On phones a card grows with its text and stretches to its
        // neighbour's height, so a row's two cards match.
        ...(phone
          ? {
              minHeight: PHONE_MIN_CARD_HEIGHT,
              paddingVertical: theme.layouts.medium,
              paddingHorizontal: theme.layouts.small,
            }
          : { height: CARD_HEIGHT, alignSelf: 'flex-start' as const }),
      }}>
      {renderBush()}
      <Image
        {...DECORATIVE_IMAGE}
        source={image}
        resizeMethod="resize"
        resizeMode="contain"
        style={{ width: 108, height: 182 }}
      />
      <SizedBox.Large height />
      <Text
        numberOfLines={phone ? 3 : undefined}
        style={{
          fontFamily: titleType.fontFamily,
          fontSize: phone ? titleType.fontSize : theme.fontSizes.h4,
          lineHeight: phone ? titleType.lineHeight : theme.lineHeights.h4,
          color: theme.colors.onSurface,
          textAlign: 'center',
          alignSelf: 'stretch',
        }}>
        {title}
      </Text>
      <Text
        numberOfLines={2}
        style={{
          fontFamily: descriptionFont,
          ...descriptionType,
          // Ink, not the muted colour: that fails on the violet panel.
          color: theme.colors.onSurface,
          textAlign: 'center',
          alignSelf: 'stretch',
          height: descriptionType.lineHeight * 2,
        }}>
        {description}
      </Text>
    </BaseButton>
  );
}
