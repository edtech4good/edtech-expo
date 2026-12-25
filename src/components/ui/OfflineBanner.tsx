import { useDesign, useFont, useTypeRole } from '@/services';
import { useAppSelector } from '@/redux';
import { getSelectedLanguage } from '@/redux/slices';
import hexAlpha from '@/utils/hexAlpha';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AccessibilityInfo,
  LayoutChangeEvent,
  Platform,
  Text,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from 'styled-components/native';

import { announceOnWeb, bannerHidden, bannerShown } from './offlineAnnouncement';

export interface OfflineBannerProps {
  visible: boolean;
  message?: string;
  // Extra top inset (e.g. a safe-area top inset) the banner should cover in
  // addition to its own height, for routes that render it at y=0 under a
  // translucent status bar (see OfflineBannerFrame's safeAreaTop prop).
  topInset?: number;
  // Reports the banner's current measured height (content + topInset, 0
  // while hidden is NOT reported here — OfflineBannerFrame handles the
  // hidden case itself) so OfflineBannerHeightContext can stay accurate
  // when Khmer copy wraps onto a second line and grows past BANNER_HEIGHT.
  onHeightChange?: (height: number) => void;
}

// Default copy comes from the offline.banner i18n key (src/locales/en.json
// / km.json). Exported so OfflineBannerFrame and fixed-height layouts
// (Container.tsx, useScreenDimension.ts, via OfflineBannerHeightContext)
// can size around the banner without duplicating this constant.
export const BANNER_HEIGHT = 36;

function WarningTriangleIcon({ color }: { color: string }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 4.5l9 15.5H3l9-15.5z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M12 10v4.5M12 17.5v.01"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default function OfflineBanner({
  visible,
  message,
  topInset = 0,
  onHeightChange,
}: OfflineBannerProps) {
  const theme = useTheme();
  const { isCorporate } = useDesign();
  const fontFamily = useFont('semi', 'body');
  const captionType = useTypeRole('caption');
  const isKhmer = useAppSelector(getSelectedLanguage) === 'km';
  // Corporate keeps its own sizes: Khmer 13 (line height 20), English 12 with
  // its natural (undefined) line height, which is what produces the one-line
  // 36pt look. Kids take the caption role of their type scale.
  const fontSize = isCorporate ? (isKhmer ? 13 : 12) : captionType.fontSize;
  const lineHeight = isCorporate
    ? isKhmer
      ? 20
      : undefined
    : captionType.lineHeight;
  const { t } = useTranslation();
  const text = message ?? t('offline.banner');

  // The banner sizes to its content instead of a fixed 36pt: the content
  // row (icon + text, with its own padding/topInset baked in) is measured
  // via onLayout, and the outer Animated.View's height target tracks that
  // measurement so a wrapped two-line Khmer string isn't clipped by
  // `overflow: hidden`. Seed with BANNER_HEIGHT + topInset so the very
  // first (English-shaped) frame renders at the same height as before,
  // before the first onLayout measurement lands.
  // The row is taken out of the flow (position absolute) because native layout
  // never gives a child more height than its parent has: inside a box fixed at
  // 36 a two-line sentence would be measured, and drawn, as one.
  const [contentHeight, setContentHeight] = useState(
    () => BANNER_HEIGHT + topInset,
  );
  const totalHeight = contentHeight;

  const height = useSharedValue(visible ? totalHeight : 0);
  const opacity = useSharedValue(visible ? 1 : 0);

  useEffect(() => {
    height.value = withTiming(visible ? totalHeight : 0, { duration: 200 });
    opacity.value = withTiming(visible ? 1 : 0, { duration: 200 });
  }, [visible, height, opacity, totalHeight]);

  // A role of "alert" alone is not spoken when a node that was hidden shows
  // up, so say the banner's text when it appears: once per offline spell (not
  // on every render, not when the language changes, not on each screen opened
  // while still offline), and never at launch while online. Banners are
  // counted (offlineAnnouncement.ts) so the spell speaks once however many
  // banners exist. Native: announceForAccessibility. Web: the app's one live
  // region (OfflineAnnouncerRegion), filled a moment after the spell starts.
  const isWeb = Platform.OS === 'web';
  const wasVisible = useRef(false);
  useEffect(() => {
    if (visible) {
      bannerShown(text, isWeb ? announceOnWeb : spoken =>
        AccessibilityInfo.announceForAccessibility(spoken),
      );
    } else if (wasVisible.current) {
      bannerHidden();
    }
    wasVisible.current = visible;
    // `text` is left out on purpose: a language switch must not re-announce.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  // Unmounting while visible (logout, router.replace) ends this banner's part of the spell.
  useEffect(
    () => () => {
      if (wasVisible.current) bannerHidden();
    },
    [],
  );

  useEffect(() => {
    onHeightChange?.(totalHeight);
  }, [totalHeight, onHeightChange]);

  const handleContentLayout = (event: LayoutChangeEvent) => {
    const measured = Math.round(event.nativeEvent.layout.height);
    setContentHeight(prev => (measured !== prev ? measured : prev));
  };

  const animatedStyle = useAnimatedStyle(() => ({
    height: height.value,
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      testID="offline-banner"
      aria-hidden={!visible}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
      style={[{ width: '100%', overflow: 'hidden' }, animatedStyle]}>
      <View
        onLayout={handleContentLayout}
        // Un-hiding a role="alert" node is itself announced by some web
        // screen readers, on top of the live region: native only.
        accessibilityRole={isWeb ? undefined : 'alert'}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          flexDirection: 'row',
          alignItems: 'center',
          width: '100%',
          paddingTop: 10 + topInset,
          paddingBottom: 10,
          paddingHorizontal: 16,
          backgroundColor: hexAlpha(theme.colors.warning, 0.18),
        }}>
        <WarningTriangleIcon color={theme.colors.warningText} />
        <Text
          style={{
            flex: 1,
            marginLeft: 8,
            fontFamily,
            fontSize,
            lineHeight,
            color: theme.colors.warningText,
          }}>
          {text}
        </Text>
      </View>
    </Animated.View>
  );
}
