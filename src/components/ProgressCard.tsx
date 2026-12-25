import { Image, Text, View } from 'react-native';
import { useTheme } from 'styled-components/native';
import { useTranslation } from 'react-i18next';
import { useMemo } from 'react';
import { useFont, useTypeRole } from '@/services';
import { ProgressCardColors } from '@/constants';
import BaseButton from './buttons/BaseButton';
import { DECORATIVE_IMAGE } from './ui/a11yHidden';
import useKidsGrid from './useKidsGrid';
import { cardLabel } from './cardLabel';

interface Props {
  themeIndex: number;
  title: string;
  description: string;
  /** 0-100. Left out: no progress line and no bar. */
  progress?: number;
  onPress?: () => void;
  /** The language of the title when it is not the interface's own. */
  titleLanguage?: string | null;
  descriptionLanguage?: string | null;
  /** Replaces the "Progress N%" line. */
  progressLabel?: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
}

const MIN_CARD_HEIGHT = 176;
/** From this window width the padding is full size. */
const WIDE_FROM = 768;
/** The picture is full size on a card at least this wide. */
const LARGE_PICTURE_FROM = 400;

export default function ProgressCard({
  title,
  description,
  progress,
  themeIndex,
  onPress = () => undefined,
  titleLanguage,
  descriptionLanguage,
  progressLabel,
  accessibilityLabel,
  accessibilityHint,
  testID,
}: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const gap = theme.layouts.large;
  const { cardWidth, layoutWidth } = useKidsGrid('progress');
  const wide = layoutWidth >= WIDE_FROM;
  const pictureSize = cardWidth >= LARGE_PICTURE_FROM ? 145 : 110;
  const padding = wide ? theme.layouts.large : theme.layouts.medium;

  const titleType = useTypeRole('cardTitle', titleLanguage);
  const descriptionType = useTypeRole('body', descriptionLanguage);
  const progressType = useTypeRole('caption');
  const progressFont = useFont('semi', 'body');

  const { background, image, primary } = useMemo(
    () => ProgressCardColors[themeIndex],
    [themeIndex],
  );

  const percent =
    progress == null || !Number.isFinite(Number(progress))
      ? undefined
      : Math.round(Math.min(100, Math.max(0, Number(progress))));
  const progressLine =
    percent === undefined
      ? undefined
      : progressLabel ?? `${t('screen.level.progressLabel')} ${percent}%`;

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
      borderRadius={16}
      justifyContent="flex-start"
      style={{
        flexDirection: 'row',
        width: cardWidth,
        minHeight: MIN_CARD_HEIGHT,
        overflow: 'hidden',
        marginLeft: gap,
        marginBottom: gap,
        paddingLeft: padding,
      }}>
      <Image
        {...DECORATIVE_IMAGE}
        source={image}
        resizeMethod="resize"
        resizeMode="contain"
        style={{ width: pictureSize, height: pictureSize }}
      />
      <View style={{ flex: 1, padding }}>
        <Text
          style={{
            fontFamily: titleType.fontFamily,
            fontSize: titleType.fontSize,
            lineHeight: titleType.lineHeight,
            color: theme.colors.onSurface,
          }}>
          {title}
        </Text>
        {!!description && (
          <Text
            numberOfLines={2}
            style={{
              marginTop: theme.layouts.tiny,
              fontFamily: descriptionType.fontFamily,
              fontSize: descriptionType.fontSize,
              lineHeight: descriptionType.lineHeight,
              color: theme.colors.onSurfaceVariant,
            }}>
            {description}
          </Text>
        )}
        {percent !== undefined && (
          <View style={{ marginTop: theme.layouts.medium }}>
            <Text
              style={{
                fontFamily: progressFont,
                fontSize: progressType.fontSize,
                lineHeight: progressType.lineHeight,
                color: theme.colors.onSurface,
                marginBottom: theme.layouts.tiny,
              }}>
              {progressLine}
            </Text>
            <View
              testID="progress-card-track"
              style={{
                height: 8,
                width: '100%',
                overflow: 'hidden',
                borderWidth: 1,
                borderColor: theme.colors.divider,
                borderRadius: 4,
                backgroundColor: theme.colors.surface,
              }}>
              <View
                testID="progress-card-bar"
                style={{
                  height: '100%',
                  width: `${percent}%`,
                  backgroundColor: primary,
                }}
              />
            </View>
          </View>
        )}
      </View>
    </BaseButton>
  );
}
