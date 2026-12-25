import { Image, ImageProps } from 'expo-image';
import { Text, View } from 'react-native';
import { useTheme } from 'styled-components/native';
import BaseButton from '@/components/buttons/BaseButton';
import { cardLabel } from '@/components/cardLabel';
import useKidsGrid from '@/components/useKidsGrid';
import { CardPill, CardStatus, NEXT_CARD_BORDER } from '@/components/ProgressCard';
import {
  ClipboardCheckIcon,
  InfoIcon,
  PencilIcon,
  PlayDiscOverlay,
} from '@/components/ui/LessonStepRow';
import {
  DECORATIVE_IMAGE,
  HIDE_FROM_SCREEN_READERS,
} from '@/components/ui/a11yHidden';
import { useTypeRole } from '@/services';
import type { ActivityType, PlannedStep } from '../lessonPlan';

/** Which card colour each group of activities has. */
const TINT: Record<ActivityType, number> = {
  learning: 0,
  practice: 1,
  quiz: 4,
};
const WELL_WIDTH = 96;
const WELL_HEIGHT = 72;
const ICON_SIZE = 32;

export interface LessonItemProps {
  step: PlannedStep;
  /** The lesson's picture, for a learning item. */
  picture?: ImageProps['source'];
  /** Said after the label of the next step. */
  upNextHint: string;
  onPress: () => void;
}

/**
 * One activity on the kids lesson screen: a picture well beside its name, its
 * question count and its status. An item this build cannot play shows its
 * notice and cannot be opened.
 */
export default function LessonItem({
  step,
  picture,
  upNextHint,
  onPress,
}: LessonItemProps) {
  const theme = useTheme();
  const gap = theme.layouts.large;
  const { cardWidth } = useKidsGrid('progress');
  const nameType = useTypeRole('cardTitle', step.nameLanguage);
  const countType = useTypeRole('body');
  const tint = theme.colors.cards[TINT[step.type]];
  const { unsupported, isNext } = step;

  return (
    <BaseButton
      testID={`activity-row-${step.type}-${step.id}`}
      onPress={unsupported ? undefined : onPress}
      disabled={unsupported}
      accessibilityRole="button"
      accessibilityState={unsupported ? { disabled: true } : undefined}
      accessibilityLabel={step.spokenAs(cardLabel(step.name, step.countText))}
      accessibilityHint={isNext ? upNextHint : undefined}
      backgroundColor={tint.light}
      borderRadius={theme.radii.card}
      justifyContent="flex-start"
      // Props, not `padding` in style: the button sets the two axes itself,
      // and on native a named side wins over the general `padding`.
      paddingHorizontal={theme.layouts.medium}
      paddingVertical={theme.layouts.medium}
      style={{
        flexDirection: 'row',
        width: cardWidth,
        marginLeft: gap,
        marginBottom: gap,
        borderWidth: isNext ? NEXT_CARD_BORDER : 0,
        borderColor: theme.colors.primary,
      }}>
      <View
        {...HIDE_FROM_SCREEN_READERS}
        style={{
          width: WELL_WIDTH,
          height: WELL_HEIGHT,
          borderRadius: theme.radii.media,
          overflow: 'hidden',
          backgroundColor: tint.primary,
          alignItems: 'center',
          justifyContent: 'center',
          marginRight: theme.layouts.medium,
        }}>
        {unsupported ? (
          <InfoIcon size={ICON_SIZE} color={theme.colors.onSurface} />
        ) : step.type === 'learning' ? (
          <>
            {picture && (
              <Image
                {...DECORATIVE_IMAGE}
                source={picture}
                style={{ width: '100%', height: '100%' }}
                contentFit="cover"
              />
            )}
            <PlayDiscOverlay />
          </>
        ) : step.type === 'practice' ? (
          <PencilIcon size={ICON_SIZE} color={theme.colors.onSurface} />
        ) : (
          <ClipboardCheckIcon size={ICON_SIZE} color={theme.colors.onSurface} />
        )}
      </View>
      <View style={{ flex: 1, gap: theme.layouts.tiny }}>
        <Text
          style={{
            fontFamily: nameType.fontFamily,
            fontSize: nameType.fontSize,
            lineHeight: nameType.lineHeight,
            color: theme.colors.onSurface,
          }}>
          {step.name}
        </Text>
        {step.countText && (
          <Text
            style={{
              fontFamily: countType.fontFamily,
              fontSize: countType.fontSize,
              lineHeight: countType.lineHeight,
              color: theme.colors.onSurface,
            }}>
            {step.countText}
          </Text>
        )}
        <CardStatus
          status={unsupported ? undefined : step.status}
          text={step.statusText}
          isNext={isNext}
          unsynced={step.unsynced}
        />
        {step.ctaLabel && <CardPill label={step.ctaLabel} />}
      </View>
    </BaseButton>
  );
}
