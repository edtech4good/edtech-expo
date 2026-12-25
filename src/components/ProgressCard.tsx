import { ImageSourcePropType, Text, View } from 'react-native';
import { useTheme } from 'styled-components/native';
import { useTranslation } from 'react-i18next';
import { useMemo } from 'react';
import { useFont, useTypeRole } from '@/services';
import { ProgressCardColors } from '@/constants';
import BaseButton from './buttons/BaseButton';
import CardPicture from './CardPicture';
import useKidsGrid from './useKidsGrid';
import { cardLabel } from './cardLabel';
import LessonStepDots, { LessonStepDotsProps } from './ui/LessonStepDots';
import StatusIcon from './ui/StatusIcon';
import { UnsyncedBadge } from './ui/LessonStepRow';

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
  /** A small line above the title, e.g. "Lesson 2". */
  eyebrow?: string;
  /** With `statusText`: an icon and a word, in place of the progress line and bar. */
  status?: CardStatusValue;
  statusText?: string;
  /** The Learning / Practice / Quiz marks under the status. */
  steps?: LessonStepDotsProps['steps'];
  /** The one card to open next: a primary border and the "up next" icon. */
  isNext?: boolean;
  /** "Start" / "Continue", as a pill. */
  ctaLabel?: string;
  /** Done on this device, not sent yet: the amber badge on the status icon. */
  unsynced?: boolean;
  /** The picture: from `ModulePictures` or `LessonPictures`, by position. */
  image: ImageSourcePropType;
  /** Where the school's own picture is: it replaces `image` once loaded. */
  uploadedImage?: string | null;
}

type CardStatusValue = 'done' | 'inProgress' | 'todo';

/** Border of the card to open next. */
export const NEXT_CARD_BORDER = 3;

/** A status icon beside its words: the state is never the colour alone. */
export function CardStatus({
  status,
  text,
  isNext,
  unsynced,
}: {
  /** Left out: the words only. */
  status?: CardStatusValue;
  text: string;
  isNext?: boolean;
  unsynced?: boolean;
}) {
  const theme = useTheme();
  const type = useTypeRole('caption');
  const font = useFont('semi', 'body');
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.layouts.small,
      }}>
      {status && (
        <View style={{ position: 'relative' }}>
          <StatusIcon status={isNext ? 'upNext' : status} size={24} />
          {unsynced && status === 'done' && <UnsyncedBadge />}
        </View>
      )}
      <Text
        style={{
          flex: 1,
          fontFamily: font,
          fontSize: type.fontSize,
          lineHeight: type.lineHeight,
          color: theme.colors.onSurface,
        }}>
        {text}
      </Text>
    </View>
  );
}

/** The "Start" / "Continue" pill. The card around it takes the press. */
export function CardPill({ label }: { label: string }) {
  const theme = useTheme();
  const type = useTypeRole('button');
  const font = useFont('bold', 'body');
  return (
    <View
      testID="cta-pill"
      style={{
        alignSelf: 'flex-start',
        justifyContent: 'center',
        minHeight: 32,
        borderRadius: theme.radii.pill,
        backgroundColor: theme.colors.primary,
        paddingHorizontal: theme.layouts.large,
        paddingVertical: theme.layouts.tiny,
      }}>
      <Text
        style={{
          fontFamily: font,
          fontSize: type.fontSize,
          lineHeight: type.lineHeight,
          color: theme.colors.onPrimary,
        }}>
        {label}
      </Text>
    </View>
  );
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
  eyebrow,
  status,
  statusText,
  steps,
  isNext = false,
  ctaLabel,
  unsynced,
  image,
  uploadedImage,
}: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const gap = theme.layouts.large;
  const { cardWidth, layoutWidth } = useKidsGrid('progress');
  // The cards that carry a status have all their text in ink, whole.
  const showsStatus = status !== undefined && statusText !== undefined;
  const wide = layoutWidth >= WIDE_FROM;
  const pictureSize = cardWidth >= LARGE_PICTURE_FROM ? 145 : 110;
  // A card with a status keeps the narrow padding while it is narrow: long
  // names need the room.
  const padding =
    wide && (!showsStatus || cardWidth >= LARGE_PICTURE_FROM)
      ? theme.layouts.large
      : theme.layouts.medium;

  const titleType = useTypeRole('cardTitle', titleLanguage);
  const descriptionType = useTypeRole('body', descriptionLanguage);
  const progressType = useTypeRole('caption');
  const progressFont = useFont('semi', 'body');

  const { background, primary } = useMemo(
    () => ProgressCardColors[themeIndex],
    [themeIndex],
  );

  const percent =
    showsStatus || progress == null || !Number.isFinite(Number(progress))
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
        borderWidth: isNext ? NEXT_CARD_BORDER : 0,
        borderColor: theme.colors.primary,
      }}>
      <CardPicture
        picture={image}
        uploaded={uploadedImage}
        width={pictureSize}
        height={pictureSize}
      />
      <View style={{ flex: 1, padding }}>
        {!!eyebrow && (
          <Text
            style={{
              fontFamily: progressFont,
              fontSize: progressType.fontSize,
              lineHeight: progressType.lineHeight,
              color: theme.colors.onSurface,
            }}>
            {eyebrow}
          </Text>
        )}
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
            numberOfLines={showsStatus ? undefined : 2}
            style={{
              marginTop: theme.layouts.tiny,
              fontFamily: descriptionType.fontFamily,
              fontSize: descriptionType.fontSize,
              lineHeight: descriptionType.lineHeight,
              color: showsStatus
                ? theme.colors.onSurface
                : theme.colors.onSurfaceVariant,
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
                height: theme.progressBar.height,
                width: '100%',
                overflow: 'hidden',
                borderWidth: theme.progressBar.outlineWidth,
                borderColor: theme.colors[theme.progressBar.outline],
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
        {(showsStatus || steps || ctaLabel) && (
          <View style={{ marginTop: theme.layouts.small, gap: theme.layouts.small }}>
            {showsStatus && (
              <CardStatus
                status={status}
                text={statusText}
                isNext={isNext}
                unsynced={unsynced}
              />
            )}
            {steps && (
              <LessonStepDots
                steps={steps}
                standalone={false}
                marks
                dotSize={16}
                labelColor={theme.colors.onSurface}
                labelType={progressType}
              />
            )}
            {!!ctaLabel && <CardPill label={ctaLabel} />}
          </View>
        )}
      </View>
    </BaseButton>
  );
}
