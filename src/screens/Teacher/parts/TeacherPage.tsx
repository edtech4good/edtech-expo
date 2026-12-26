import { MaterialIcons } from '@expo/vector-icons';
import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, Text, View, ViewStyle } from 'react-native';
import { useTheme } from 'styled-components/native';

import AppIconButton from '@/components/ui/AppIconButton';
import ContentUnavailable from '@/components/ui/ContentUnavailable';
import usePageText from '@/components/ui/usePageText';
import { useAppSelector } from '@/redux';
import { getSelectedLanguage } from '@/redux/slices';
import { useDesign, useNavShell, type TeacherAnswer } from '@/services';

import { asOfText, savedText } from '../logic/words';
import { useSmallSize } from './sizes';
import Spoken from './Spoken';
import TextLink from './TextLink';

/**
 * The measures of a teacher's page: 18 around one column on a phone; on a wide
 * window (useNavShell().usesTabletType) 28 around at most 1120 of content.
 * `content` is for the column inside the scroller, `scroll` for the scroller's
 * contentContainerStyle.
 */
export function usePageFrame(): {
  wide: boolean;
  scroll: ViewStyle;
  content: ViewStyle;
} {
  const { usesTabletType: wide } = useNavShell();
  return {
    wide,
    scroll: { flexGrow: 1, padding: wide ? 28 : 18, alignItems: 'center' },
    content: { width: '100%', maxWidth: 1120, flexGrow: 1, gap: wide ? 18 : 14 },
  };
}

/**
 * The page's own title, drawn only where there is no header bar: corporate
 * with its rail or sidebar, on a page that is not a detail page.
 */
export function PageTitle({ title, hasHeader = false }: { title: string; hasHeader?: boolean }) {
  const { hasPermanentNav } = useNavShell();
  const { text, theme } = usePageText();
  if (hasHeader || !hasPermanentNav) return null;
  return (
    <Text
      accessibilityRole="header"
      style={text('display', 'bold', 28, theme.colors.onBackground, 34)}>
      {title}
    </Text>
  );
}

/** Over a kept answer that could not be asked for again. Nothing otherwise. */
export function SavedNote<T extends { asof: string }>({ answer }: { answer: TeacherAnswer<T> }) {
  const { t } = useTranslation();
  const language = useAppSelector(getSelectedLanguage);
  const { text, theme } = usePageText();
  const small = useSmallSize();
  const { isCorporate } = useDesign();
  const asof = answer.keptAsof ?? answer.data?.asof;
  if (!answer.stale || asof === undefined) return null;
  return (
    <View
      testID="teacher-saved-note"
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        columnGap: 12,
        paddingHorizontal: 14,
        paddingVertical: 4,
        borderRadius: theme.radii.card,
        backgroundColor: theme.colors.surfaceVariant,
      }}>
      <Text
        accessibilityLiveRegion="polite"
        style={[
          text('body', 'normal', small, theme.colors.onBackground, 18),
          { flexGrow: 1, flexShrink: 1, flexBasis: 200 },
        ]}>
        {savedText(asof, answer.now, t, language)}
      </Text>
      <TextLink
        testID="teacher-saved-retry"
        label={t('screen.myProgress.retry')}
        onPress={answer.refresh}
        // The kids primary is under 4.5:1 on this grey.
        color={isCorporate ? undefined : theme.colors.selectionText}
      />
    </View>
  );
}

/** The line at the end of a page: how old the answer is, and asking again. */
export function AsOfLine<T extends { asof: string }>({ answer }: { answer: TeacherAnswer<T> }) {
  const { t } = useTranslation();
  const language = useAppSelector(getSelectedLanguage);
  const { text, theme } = usePageText();
  const small = useSmallSize();
  if (!answer.data) return null;
  return (
    <View
      testID="teacher-as-of"
      style={{
        // At the foot of the page when the page is short.
        marginTop: 'auto',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
      }}>
      <Text
        style={[
          text('body', 'normal', small, theme.colors.onSurfaceVariant, 18),
          { flexShrink: 1, textAlign: 'center' },
        ]}>
        {asOfText(answer.data.asof, answer.now, t, language)}
      </Text>
      <AppIconButton
        testID="teacher-refresh"
        size={36}
        accessibilityLabel={t('teacher.refresh')}
        onPress={answer.refresh}
        icon={
          <MaterialIcons name="refresh" size={20} color={theme.colors.onSurfaceVariant} />
        }
      />
    </View>
  );
}

/**
 * What a page shows when it has no answer: `skeleton` while loading (spoken as
 * "Loading"), else why it cannot be shown, with Retry, and Back when the page
 * has somewhere to go back to. A page that is gone offers only Back, when
 * there is one. null when there is an answer, or nothing to say yet.
 */
export function pageState<T>(
  answer: TeacherAnswer<T>,
  { skeleton, onBack, loadingWord }: { skeleton: ReactNode; onBack?: () => void; loadingWord: string },
): ReactNode {
  if (answer.data !== undefined) return null;
  if (answer.unavailable) {
    return (
      <ContentUnavailable
        testIDPrefix="teacher-unavailable"
        reason={answer.unavailable}
        onRetry={answer.gone && onBack ? undefined : answer.refresh}
        onBack={onBack}
      />
    );
  }
  if (!answer.loading) return null;
  return (
    <Spoken testID="teacher-loading" sentence={loadingWord} style={{ gap: 14 }}>
      {skeleton}
    </Spoken>
  );
}

/** Pull to refresh: the spinner shows for a pull, not for the page's own asking. */
export function useRefreshControl(refresh: () => Promise<void>) {
  const theme = useTheme();
  const [pulled, setPulled] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const onRefresh = useCallback(() => {
    setPulled(true);
    refresh().finally(() => {
      if (alive.current) setPulled(false);
    });
  }, [refresh]);
  return (
    <RefreshControl
      refreshing={pulled}
      onRefresh={onRefresh}
      colors={[theme.colors.primary]}
      tintColor={theme.colors.primary}
    />
  );
}

export interface TeacherPageProps<T> {
  /** Drawn only where there is no header bar. */
  title: string;
  /** A detail page: it always has a header bar. */
  hasHeader?: boolean;
  answer: TeacherAnswer<T>;
  /** Blocks shaped as the page (components/ui/SkeletonBlock). */
  skeleton: ReactNode;
  /** Detail pages: where Back goes when the page cannot be shown. */
  onBack?: () => void;
  /**
   * What stays whatever the answer is (a ClassChoice), so that a teacher can
   * leave a class that cannot be read.
   */
  above?: ReactNode;
  children: (data: T) => ReactNode;
  testID?: string;
}

/**
 * The frame of a teacher's page: background, width, title, the saved note, the
 * states, the page itself and the "As of" line, in a scroller with pull to
 * refresh. A page with its own scroller (a FlatList) puts the parts above
 * together itself.
 */
export default function TeacherPage<T extends { asof: string }>({
  title,
  hasHeader,
  answer,
  skeleton,
  onBack,
  above,
  children,
  testID,
}: TeacherPageProps<T>) {
  const theme = useTheme();
  const { t } = useTranslation();
  const frame = usePageFrame();
  const refreshControl = useRefreshControl(answer.refresh);
  return (
    <ScrollView
      testID={testID}
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={frame.scroll}
      keyboardShouldPersistTaps="handled"
      refreshControl={refreshControl}>
      <View style={frame.content}>
        <PageTitle title={title} hasHeader={hasHeader} />
        <SavedNote answer={answer} />
        {above}
        {answer.data !== undefined
          ? children(answer.data)
          : pageState(answer, { skeleton, onBack, loadingWord: t('teacher.loading') })}
        <AsOfLine answer={answer} />
      </View>
    </ScrollView>
  );
}
