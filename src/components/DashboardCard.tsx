import { Text, View } from 'react-native';
import { useTheme } from 'styled-components/native';
import { useTranslation } from 'react-i18next';
import { useMemo } from 'react';
import { useFont, useTypeRole } from '@/services';
import Column from './layouts/Column';
import { Icons } from '@/assets_edtech';
import Expanded from './layouts/Expanded';
import { DashboardCardColors } from '@/constants';
import SizedBox from './layouts/SizedBox';
import BaseButton from './buttons/BaseButton';
import CardPicture from './CardPicture';
import { HIDE_FROM_SCREEN_READERS } from './ui/a11yHidden';
import useKidsGrid from './useKidsGrid';
import { cardLabel } from './cardLabel';

interface Props {
  themeIndex: number;
  title: string;
  description: string;
  /** Where the school's own picture is: it replaces the animal once loaded. */
  uploadedImage?: string | null;
  /** 0-100. Left out: no progress line and no bar. */
  progress?: number;
  onPress?: () => void;
  /** The language of the title when it is not the interface's own. */
  titleLanguage?: string | null;
  descriptionLanguage?: string | null;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
}

const MIN_CARD_HEIGHT = 340;
const PHONE_MIN_CARD_HEIGHT = 280;
/** From this window width the card is taller. */
const WIDE_FROM = 768;

export default function DashboardCard({
  description,
  onPress = () => undefined,
  themeIndex,
  title,
  uploadedImage,
  progress,
  titleLanguage,
  descriptionLanguage,
  accessibilityLabel,
  accessibilityHint,
  testID,
}: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const gap = theme.layouts.large;
  const { cardWidth, layoutWidth } = useKidsGrid('dashboard');
  const phone = layoutWidth < WIDE_FROM;

  const titleType = useTypeRole('cardTitle', titleLanguage);
  const bodyType = useTypeRole('body', descriptionLanguage);
  const progressType = useTypeRole('caption');
  const progressFont = useFont('semi', 'body');

  const percent =
    progress == null || !Number.isFinite(Number(progress))
      ? undefined
      : Math.round(Math.min(100, Math.max(0, Number(progress))));
  const progressLine =
    percent === undefined
      ? undefined
      : `${t('screen.level.progressLabel')} ${percent}%`;

  const { background, image, foreground, primary } = useMemo(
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
        {/* The file has a width and a viewBox (227 x 120) but no height, and
            native then draws it with none: a straight line. */}
        <Icons.Bush
          fill={foreground}
          width={cardWidth}
          height={(cardWidth * 120) / 227}
        />
        <Expanded borderRadius={0} backgroundColor={foreground} />
      </Column>
    );
  };

  return (
    <BaseButton
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        accessibilityLabel ?? cardLabel(title, description, progressLine)
      }
      accessibilityHint={accessibilityHint}
      testID={testID}
      backgroundColor={background}
      borderRadius={theme.layouts.large}
      justifyContent="flex-start"
      style={{
        flexDirection: 'column',
        width: cardWidth,
        overflow: 'hidden',
        marginLeft: gap,
        marginBottom: gap,
        // A card grows with its text and stretches to its neighbours'
        // height, so the cards of a row match.
        minHeight: phone ? PHONE_MIN_CARD_HEIGHT : MIN_CARD_HEIGHT,
        paddingVertical: theme.layouts.medium,
        paddingHorizontal: theme.layouts.small,
      }}>
      {renderBush()}
      <CardPicture
        picture={image}
        uploaded={uploadedImage}
        width={108}
        height={182}
        // The animals are tall and narrow, a school's pictures are wide.
        wide
      />
      <SizedBox.Large height />
      <Text
        style={{
          fontFamily: titleType.fontFamily,
          fontSize: titleType.fontSize,
          lineHeight: titleType.lineHeight,
          color: theme.colors.onSurface,
          textAlign: 'center',
          alignSelf: 'stretch',
        }}>
        {title}
      </Text>
      <Text
        numberOfLines={2}
        style={{
          marginTop: theme.layouts.tiny,
          fontFamily: bodyType.fontFamily,
          fontSize: bodyType.fontSize,
          lineHeight: bodyType.lineHeight,
          // Ink, not the muted colour: that fails on the violet panel.
          color: theme.colors.onSurface,
          textAlign: 'center',
          alignSelf: 'stretch',
          minHeight: bodyType.lineHeight * 2,
        }}>
        {description}
      </Text>
      {/* At the foot of the card, so the bars of a row are level. */}
      {percent !== undefined && (
        <View
          style={{
            marginTop: 'auto',
            paddingTop: theme.layouts.medium,
            alignSelf: 'stretch',
          }}>
          <Text
            style={{
              fontFamily: progressFont,
              fontSize: progressType.fontSize,
              lineHeight: progressType.lineHeight,
              color: theme.colors.onSurface,
              textAlign: 'center',
              marginBottom: theme.layouts.tiny,
            }}>
            {progressLine}
          </Text>
          <View
            testID="dashboard-card-track"
            style={{
              height: theme.progressBar.height,
              width: '100%',
              overflow: 'hidden',
              borderWidth: theme.progressBar.outlineWidth,
              // The edge has to show on the tinted card and on the panel.
              borderColor: theme.colors[theme.progressBar.outline],
              borderRadius: theme.radii.pill,
              backgroundColor: theme.colors.surface,
            }}>
            <View
              testID="dashboard-card-bar"
              style={{
                height: '100%',
                width: `${percent}%`,
                backgroundColor: primary,
              }}
            />
          </View>
        </View>
      )}
    </BaseButton>
  );
}
