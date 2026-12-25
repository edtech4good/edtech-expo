import { AppButton, EyebrowText } from '@/components';
import { QuestionColumn } from '@/components/kit';
import { HIDE_FROM_SCREEN_READERS } from '@/components/ui/a11yHidden';
import { useFont, useTypeRole } from '@/services';
import { ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from 'styled-components/native';

import { ResultBand } from './resultBand';
import { pickCharacter } from './mascot';
import ResultIllustration, { hasResultIllustration, MASCOT_GAP } from './ResultIllustration';
import useReducedMotion from './useReducedMotion';

/**
 * `stacked`: picture, words and Finish one under another. `beside`: picture
 * left of the words, at full size (kids, a low tablet). `compact`: the same
 * row in small sizes (a phone on its side; kids, a low window too narrow for
 * the full sizes).
 */
export type ResultLayout = 'stacked' | 'beside' | 'compact';

export interface CorporateResultProps {
  band: ResultBand;
  score: number;
  maxScore: number;
  percentage: number;
  metaLine: string;
  onFinish: () => void;
  /** The language of the names in `metaLine`, when it is not the interface's. */
  metaLanguage?: string;
  /**
   * Kids design: the picture drawn instead of the animated mascot, sized for
   * the layout it is in.
   */
  illustration?: (layout: ResultLayout) => ReactNode;
  /**
   * Kids design: a picture behind the page. With it the page is `surface` and
   * the result sits on a card, so the picture never runs behind the words.
   */
  scenery?: ReactNode;
  /** The ring's fill on a pass, where the theme's mint card colour is another. */
  passFill?: string;
}

const EASE = Easing.bezier(0.22, 1, 0.36, 1);
const RING_MS = 900;
/** On wide screens the Finish pill stops at this width, centred. */
const FINISH_MAX_WIDTH = 360;
/** The card under the words when there is scenery behind the page. */
const CARD_MAX_WIDTH = 560;
/** Phones turned sideways are too short for the stacked layout. */
const COMPACT_HEIGHT = 500;
/** With scenery, a window narrower than this (split screen) always stacks. */
const SIDE_BY_SIDE_MIN_WIDTH = 480;
/** With scenery, Finish is as wide as the card below this width. */
const CARD_WIDE_FINISH_BELOW = 768;
/** With scenery, a stacked window under this height closes up its gaps. */
const ROOMY_HEIGHT = 800;
/**
 * With scenery, a window wider than high and under this height puts the picture
 * beside the card, so that Finish is in view. The stacked page needs 826 with
 * the header (Khmer, the longest hint, names on two lines); 24 more is left for
 * a status bar.
 */
const STACKED_MIN_HEIGHT = 850;
/** Below this width the large picture and ring do not fit beside the words. */
const BESIDE_MIN_WIDTH = 768;
/**
 * With scenery, a window wider than high but narrower than that goes side by
 * side in the small sizes under this height. The stacked page needs 696 here;
 * 24 more is left for a status bar.
 */
const NARROW_STACKED_MIN_HEIGHT = 720;

/** Readable by screen readers, invisible and out of the layout. */
const VISUALLY_HIDDEN = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  opacity: 0,
} as const;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// ---------------------------------------------------------------- ring
function ScoreRing({
  percentage,
  size,
  arc,
  fill,
  reduced,
  label,
}: {
  percentage: number;
  size: number;
  arc: string;
  fill: string;
  reduced: boolean | null;
  label: string;
}) {
  const theme = useTheme();
  const fontFamily = useFont('bold', 'display');
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const target = Math.min(1, Math.max(0, percentage / 100));
  const progress = useSharedValue(0);

  useEffect(() => {
    if (reduced === null) return; // not known yet: hold at empty
    progress.value = reduced
      ? target
      : withTiming(target, { duration: RING_MS, easing: EASE });
  }, [reduced, target, progress]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - progress.value),
  }));

  return (
    <View
      // The headline and score line carry the meaning; the ring is a picture.
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      aria-hidden
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Circle cx={size / 2} cy={size / 2} r={radius - strokeWidth / 2} fill={fill} />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={theme.colors.divider}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={arc}
          strokeWidth={strokeWidth}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circumference}, ${circumference}`}
          animatedProps={animatedProps}
          rotation={-90}
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <Text
        style={{
          position: 'absolute',
          fontFamily,
          fontSize: size * 0.28,
          color: theme.colors.onBackground,
        }}>
        {label}
      </Text>
    </View>
  );
}

// ---------------------------------------------------------------- screen
/**
 * The result of a quiz, for both designs. Corporate passes only the result;
 * kids also passes its picture and its scenery, and takes its colours from the
 * kids theme.
 */
export default function CorporateResult({
  band,
  score,
  maxScore,
  percentage,
  metaLine,
  onFinish,
  metaLanguage,
  illustration,
  scenery,
  passFill,
}: CorporateResultProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const title = useTypeRole('screenTitle');
  const body = useTypeRole('body');
  // One mascot per mount: random, never re-rolled by a re-render.
  const [character] = useState(() => pickCharacter());
  const lowAndNarrow =
    Boolean(scenery) &&
    width > height &&
    width >= SIDE_BY_SIDE_MIN_WIDTH &&
    width < BESIDE_MIN_WIDTH &&
    height < NARROW_STACKED_MIN_HEIGHT;
  const compact =
    lowAndNarrow ||
    (height < COMPACT_HEIGHT && (!scenery || width >= SIDE_BY_SIDE_MIN_WIDTH));
  const low =
    Boolean(scenery) &&
    !compact &&
    width > height &&
    width >= BESIDE_MIN_WIDTH &&
    height < STACKED_MIN_HEIGHT;
  const sideBySide = compact || low;
  const layout: ResultLayout = compact ? 'compact' : low ? 'beside' : 'stacked';
  const tight = Boolean(scenery) && !sideBySide && height < ROOMY_HEIGHT;
  const cardWideFinish = Boolean(scenery) && width < CARD_WIDE_FINISH_BELOW;
  const passed = band === 'passed';

  // Colour follows the band, never red or orange. Pass: success green text
  // (successText, 5.4:1 on white) with a green arc on a pale disc: mint in
  // corporate, the colour passed in as `passFill` otherwise.
  // Otherwise: the brand blue arc and ink.
  const arc = passed ? theme.colors.successText : theme.colors.primary;
  const ringFill = passed
    ? passFill ?? theme.colors.cards[1].primary
    : theme.colors.primaryLight;
  const headlineColor = passed ? theme.colors.successText : theme.colors.onBackground;

  const headline = t(`corporate.result.${band}Title`);
  const score_ = t('corporate.result.score', { score, max: maxScore });
  const spoken = t('corporate.result.scoreSpoken', {
    score,
    max: maxScore,
    percent: Math.round(percentage),
  });
  const hint =
    band === 'close'
      ? t('corporate.result.closeHint')
      : band === 'far'
        ? t('corporate.result.farHint')
        : null;

  const ringSize = compact ? 112 : 148;

  const headlineNode = (
    <View>
      <Text
        accessibilityRole="header"
        aria-level={1}
        style={{
          fontFamily: title.fontFamily,
          fontSize: title.fontSize,
          lineHeight: title.lineHeight,
          color: headlineColor,
          textAlign: sideBySide ? 'left' : 'center',
        }}>
        {headline}
      </Text>
    </View>
  );

  const textColumn = (
    <View style={{ alignItems: sideBySide ? 'flex-start' : 'center', flexShrink: 1 }}>
      {headlineNode}
      {/* Native reads the label. Web ignores aria-label on a plain Text, so
          there the visible line is hidden from assistive tech and the full
          sentence (with the percent) is read from a visually hidden twin. */}
      <Text
        accessibilityLabel={Platform.OS === 'web' ? undefined : spoken}
        aria-hidden={Platform.OS === 'web' ? true : undefined}
        style={{
          marginTop: 8,
          fontFamily: body.fontFamily,
          fontSize: body.fontSize + 1,
          lineHeight: body.lineHeight + 2,
          color: theme.colors.onSurface,
          textAlign: sideBySide ? 'left' : 'center',
        }}>
        {score_}
      </Text>
      {Platform.OS === 'web' && (
        <Text style={VISUALLY_HIDDEN}>{spoken}</Text>
      )}
      {hint && (
        <Text
          style={{
            marginTop: 4,
            maxWidth: 440,
            fontFamily: body.fontFamily,
            fontSize: body.fontSize,
            lineHeight: body.lineHeight,
            color: theme.colors.onSurfaceVariant,
            textAlign: sideBySide ? 'left' : 'center',
          }}>
          {hint}
        </Text>
      )}
      {metaLine.length > 0 && (
        <View style={{ marginTop: compact ? 8 : 16 }}>
          <EyebrowText
            textLanguage={metaLanguage}
            style={scenery && !sideBySide ? { textAlign: 'center' } : undefined}>
            {metaLine}
          </EyebrowText>
        </View>
      )}
    </View>
  );

  const ring = (
    <View style={{ width: ringSize, height: ringSize }}>
      <ScoreRing
        percentage={percentage}
        size={ringSize}
        arc={arc}
        fill={ringFill}
        reduced={reduced}
        label={`${Math.round(percentage)}%`}
      />
    </View>
  );

  const showMascot = Boolean(illustration) || hasResultIllustration();
  const mascot = illustration ? (
    illustration(layout)
  ) : (
    <ResultIllustration
      band={band}
      character={character}
      reducedMotion={reduced !== false}
      compact={compact}
    />
  );

  const summary = sideBySide ? (
    <>
      {ring}
      {textColumn}
    </>
  ) : (
    <>
      {/* The stack header already says "Result"; don't read it twice (F-09). */}
      <EyebrowText {...HIDE_FROM_SCREEN_READERS}>
        {t('screen.result.header')}
      </EyebrowText>
      <View style={{ height: tight ? 12 : 20 }} />
      {ring}
      <View style={{ height: tight ? 12 : 24 }} />
      {textColumn}
    </>
  );
  // Without scenery the words sit straight on the page.
  const framed = scenery ? (
    <View
      testID="result-card"
      style={{
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.divider,
        borderRadius: theme.radii.card,
        padding: 24,
        maxWidth: CARD_MAX_WIDTH,
        alignItems: 'center',
        ...(sideBySide
          ? { flexDirection: 'row', gap: 28, flexShrink: 1 }
          : { width: '100%' }),
      }}>
      {summary}
    </View>
  ) : (
    summary
  );

  const finish = (
    // A normal pill: full width on phones, capped and centred on wide screens.
    <View
      testID={scenery ? 'finish-slot' : undefined}
      style={{
        width: '100%',
        maxWidth: cardWideFinish ? CARD_MAX_WIDTH : FINISH_MAX_WIDTH,
        alignSelf: 'center',
      }}>
      <AppButton label={t('screen.result.finishButton')} onPress={onFinish} fullWidth />
    </View>
  );
  // Side by side below 768 (a small phone sideways, or a low, narrow window such
  // as half of a laptop's browser), Finish goes under the card to share its width.
  const finishUnderCard = compact && cardWideFinish;

  const page = (
    <ScrollView
      style={{
        flex: 1,
        backgroundColor: scenery ? 'transparent' : theme.colors.background,
      }}
      contentContainerStyle={{
        flexGrow: 1,
        justifyContent: 'center',
        paddingVertical: compact ? 8 : theme.layouts.pageVerticalPadding,
      }}>
      <QuestionColumn>
        <View style={{ alignItems: 'center' }}>
          {!sideBySide && showMascot && (
            <View style={{ marginBottom: tight ? 8 : MASCOT_GAP }}>{mascot}</View>
          )}
          {sideBySide ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 28 }}>
              {showMascot && mascot}
              {finishUnderCard ? (
                <View style={{ flexShrink: 1 }}>
                  {framed}
                  <View style={{ height: 16 }} />
                  {finish}
                </View>
              ) : (
                framed
              )}
            </View>
          ) : (
            framed
          )}
          {!finishUnderCard && (
            <>
              <View style={{ height: compact || tight ? 16 : 32 }} />
              {finish}
            </>
          )}
        </View>
      </QuestionColumn>
    </ScrollView>
  );

  if (!scenery) return page;

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.surface }}>
      {scenery}
      {page}
    </View>
  );
}
