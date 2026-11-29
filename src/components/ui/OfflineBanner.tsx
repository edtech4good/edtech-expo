import { useFont } from '@/services';
import { useAppSelector } from '@/redux';
import { getSelectedLanguage } from '@/redux/slices';
import hexAlpha from '@/utils/hexAlpha';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AccessibilityInfo,
  LayoutChangeEvent,
  Platform,
  StyleSheet,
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

import { bannerHidden, bannerShown } from './offlineAnnouncement';
import {
  createAnnouncer,
  INITIAL_REGION_TEXT,
} from '../kit/announcerLogic';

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
  const fontFamily = useFont('semi', 'body');
  const isKhmer = useAppSelector(getSelectedLanguage) === 'km';
  // Khmer floor: never below 13px, line height per the v2.1 type scale's
  // caption role (13/20) — English keeps its own natural (undefined)
  // line height, which is what already produces the one-line 36pt look.
  const fontSize = isKhmer ? 13 : 12;
  const lineHeight = isKhmer ? 20 : undefined;
  const { t } = useTranslation();
  const text = message ?? t('offline.banner');

  // The banner sizes to its content instead of a fixed 36pt: the content
  // row (icon + text, with its own padding/topInset baked in) is measured
  // via onLayout, and the outer Animated.View's height target tracks that
  // measurement so a wrapped two-line Khmer string isn't clipped by
  // `overflow: hidden`. Seed with BANNER_HEIGHT + topInset so the very
  // first (English-shaped) frame renders at the same height as before,
  // before the first onLayout measurement lands.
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
  // while still offline), and never at launch while online.
  //  - Native: announceForAccessibility, deduped across the banners that exist
  //    (see offlineAnnouncement.ts).
  //  - Web: an always-mounted, empty polite live region (below) that is filled
  //    a moment after the banner shows, the way Announcer does it; a region that
  //    already holds its text when it turns live is not read.
  const isWeb = Platform.OS === 'web';
  const wasVisible = useRef(false);
  const [regionText, setRegionText] = useState(INITIAL_REGION_TEXT);
  const webAnnouncer = useMemo(
    () =>
      createAnnouncer({
        platform: 'web',
        announceNative: () => undefined,
        setRegionText,
        schedule: (fn, ms) => setTimeout(fn, ms),
        cancel: h => clearTimeout(h as ReturnType<typeof setTimeout>),
      }),
    [],
  );
  useEffect(() => {
    if (visible) {
      if (isWeb) webAnnouncer.announce(text);
      else
        bannerShown(text, spoken =>
          AccessibilityInfo.announceForAccessibility(spoken),
        );
    } else if (wasVisible.current) {
      if (isWeb) {
        webAnnouncer.dispose();
        setRegionText(INITIAL_REGION_TEXT);
      } else bannerHidden();
    }
    wasVisible.current = visible;
    // `text` is left out on purpose: a language switch must not re-announce.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  // Unmounting while visible (logout, router.replace) ends this banner's part of the spell.
  useEffect(
    () => () => {
      if (wasVisible.current && !isWeb) bannerHidden();
      webAnnouncer.dispose();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    <>
    <Animated.View
      testID="offline-banner"
      aria-hidden={!visible}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
      style={[{ width: '100%', overflow: 'hidden' }, animatedStyle]}>
      <View
        onLayout={handleContentLayout}
        accessibilityRole="alert"
        style={{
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
    {isWeb ? (
      <View pointerEvents="none" style={styles.region}>
        <Text
          testID="offline-announcer-region"
          // rn-web maps `role` to the DOM attribute; aria-live makes it polite.
          {...({ role: 'status', 'aria-live': 'polite', 'aria-atomic': true } as object)}>
          {regionText}
        </Text>
      </View>
    ) : null}
    </>
  );
}

// Visually hidden but still in the accessibility tree, as in Announcer.
const styles = StyleSheet.create({
  region: {
    position: 'absolute',
    width: 1,
    height: 1,
    overflow: 'hidden',
    opacity: 0.01,
  },
});
