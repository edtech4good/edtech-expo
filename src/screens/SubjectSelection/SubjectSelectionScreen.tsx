import {
  AppTextField,
  CorporateCardGrid,
  DashboardCard,
  DefaultBackgroundImage,
  EyebrowText,
  LayoutScrollView,
  SizedBox,
} from '@/components';
import useKidsGrid from '@/components/useKidsGrid';
import { router, useFocusEffect, useNavigation } from 'expo-router';
import ContentUnavailable from '@/components/ui/ContentUnavailable';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DashboardCardColors } from '@/constants';
import { useTheme } from 'styled-components/native';
import { FlatList, Text, View } from 'react-native';
import {
  useAuth,
  useDesign,
  useFont,
  useProgressSummary,
  useTypeRole,
} from '@/services';
import { KeyExtractorHelper, getRemoteResourceUrl } from '@/utils';
import { useSubject } from '@/services';
import { CurriculumProgressRow, Subject } from '@/models';
import { useTranslation } from 'react-i18next';
import { matchesContentText } from '@/i18n/contentText';
import { HIDE_FROM_SCREEN_READERS } from '@/components/ui/a11yHidden';
import {
  HOME_SHOW_BELL,
  HOME_SHOW_CATEGORY_CHIPS,
  HOME_SHOW_CONTINUE_LEARNING,
  greetingKeyAt,
  initialsOf,
} from './homeHeader';
import {
  HomeBellSlot,
  HomeCategoryChipsSlot,
  HomeContinueLearningSlot,
} from './HomeHeaderSlots';

// Corporate curricula grid. Each card's % pill and bar come from the same
// progress summary as My progress (lessons completed / all lessons in the
// curriculum), matched by curriculumid. No summary row (not loaded yet, or
// not enrolled) means no pill and no bar; the server's points-based
// `subject.progress` is no longer shown. Its own component so the summary
// fetch only runs once the grid is shown.
function CorporateSubjectGrid({
  subjects,
  onPress,
}: {
  subjects: Subject[];
  onPress: (subject: Subject) => void;
}) {
  const { summary } = useProgressSummary();
  const curricula: CurriculumProgressRow[] = summary?.curricula ?? [];
  const percentByCurriculum = new Map<string, number>(
    curricula.map(row => [String(row.curriculumId), row.percent]),
  );

  return (
    <CorporateCardGrid
      items={subjects.map(subject => {
        const remoteUrl = getRemoteResourceUrl(
          `curriculum-${subject.curriculumid}.jpg`,
        );
        const percent = percentByCurriculum.get(String(subject.curriculumid));
        return {
          key: subject.curriculumid,
          title: subject.curriculumname,
          titleLanguage: subject.textLanguage?.curriculumname,
          meta: subject.curriculumdescription,
          metaLanguage: subject.textLanguage?.curriculumdescription,
          progress: percent === undefined ? undefined : percent / 100,
          imageSource: remoteUrl ? { uri: remoteUrl } : undefined,
          onPress: () => onPress(subject),
        };
      })}
    />
  );
}

// Kids curriculum cards: the same percent as My progress and the corporate
// grid. No summary row means no line and no bar.
function KidsSubjectList({
  subjects,
  onPress,
}: {
  subjects: Subject[];
  onPress: (subject: Subject) => void;
}) {
  const { summary } = useProgressSummary();
  const curricula: CurriculumProgressRow[] = summary?.curricula ?? [];
  const numOfColumn = useKidsGrid('dashboard').columns;

  const renderItemSeparator = () => <SizedBox.Large height />;

  const renderItem = ({ item, index }: { item: Subject; index: number }) => {
    const imageIndex = index % DashboardCardColors.length;
    const row = curricula.find(
      c => String(c.curriculumId) === String(item.curriculumid),
    );
    return (
      <DashboardCard
        themeIndex={imageIndex}
        title={item.curriculumname}
        titleLanguage={item.textLanguage?.curriculumname}
        description={item.curriculumdescription}
        descriptionLanguage={item.textLanguage?.curriculumdescription}
        uploadedImage={getRemoteResourceUrl(
          `curriculum-${item.curriculumid}.jpg`,
        )}
        progress={row?.percent}
        onPress={() => onPress(item)}
      />
    );
  };

  return (
    <FlatList
      key={numOfColumn}
      style={{ flex: 1, width: '100%' }}
      contentContainerStyle={{
        justifyContent: 'flex-start',
        alignItems: 'flex-start',
      }}
      data={subjects}
      // The summary can arrive after the cards are drawn.
      extraData={summary}
      numColumns={numOfColumn}
      ListHeaderComponent={renderItemSeparator}
      renderItem={renderItem}
      keyExtractor={KeyExtractorHelper}
    />
  );
}

export default function CourseSelectionScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const { t } = useTranslation();
  const { isCorporate } = useDesign();
  const { profile } = useAuth();
  // Home greeting name — README §2 "Space Grotesk 700 20px name" matches
  // the 'cardTitle' role (design v2.1 Khmer type scale) exactly.
  const greetingType = useTypeRole('cardTitle');
  const sectionType = useTypeRole('cardTitle');
  const initialsFont = useFont('bold', 'display');
  const [query, setQuery] = useState('');
  const { fetch, subjects, selectSubject, unavailable } = useSubject();

  useEffect(() => {
    navigation.setOptions({ title: t('screen.subject.header') });
  }, []);

  // Fetch on mount and every time Home regains focus (as the Library does),
  // so a failed first load is retried on return, not only after a relaunch.
  const fetchRef = useRef(fetch);
  fetchRef.current = fetch;
  useFocusEffect(
    useCallback(() => {
      fetchRef.current();
    }, []),
  );

  const handleItemPress = async (cur: Subject) => {
    await selectSubject(cur);
    router.navigate({
      pathname: '/home/courses',
      params: { curriculumid: cur.curriculumid },
    });
  };

  // Nothing saved and no way to get the list: a message, not an empty grid.
  // Home has no screen before it, so no back button.
  if (unavailable)
    return <ContentUnavailable reason={unavailable} onRetry={() => fetch()} />;

  if (isCorporate) {
    // Corporate Home/Curricula per the handoff (§2/§6), tablet/web-first:
    // greeting header, search pill (client-side filter — the API has no
    // search endpoint), curriculum card grid. Category chips and the
    // continue-learning row are deferred: curricula carry no category data,
    // and no endpoint exposes "resume where you left off" yet (the JWT's
    // studentcurrentlessonid/levelid claims are typed but unpopulated).
    const trimmedQuery = query.trim().toLowerCase();
    // Filters on the text shown (the translation, in the interface language)
    // and on the base text it replaced (bilingual content).
    const visibleSubjects = trimmedQuery
      ? subjects.filter(s =>
          matchesContentText(s, 'curriculumname', trimmedQuery),
        )
      : subjects;

    const studentName = [profile?.studentfirstname, profile?.studentlastname]
      .filter(Boolean)
      .join(' ');
    const initials = initialsOf(
      profile?.studentfirstname,
      profile?.studentlastname,
    );

    // The greeting/search header is a SIBLING of the grid's FlatList, not
    // its ListHeaderComponent: header cells re-mount inside VirtualizedList
    // when the list re-renders per keystroke, which tears down the search
    // field's DOM node and drops focus after every character typed.
    return (
      <LayoutScrollView backgroundColor={theme.colors.background}>
        <View style={{ flex: 1, width: '100%', maxWidth: 1024 }}>
          <View
            style={{
              paddingHorizontal: theme.layouts.pageHorizontalPadding,
              paddingTop: theme.layouts.pageVerticalPadding,
            }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              {initials !== '' && (
                // Decorative: the name is read right beside it.
                <View
                  {...HIDE_FROM_SCREEN_READERS}
                  testID="home-avatar"
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: theme.radii.pill,
                    backgroundColor: theme.colors.primaryLight,
                    justifyContent: 'center',
                    alignItems: 'center',
                  }}>
                  <Text
                    style={{
                      fontFamily: initialsFont,
                      fontSize: 16,
                      color: theme.colors.primary,
                    }}>
                    {initials}
                  </Text>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <EyebrowText size={10} color={theme.colors.primary}>
                  {t(greetingKeyAt(new Date()))}
                </EyebrowText>
                {studentName !== '' && (
                  <Text
                    style={{
                      marginTop: 2,
                      fontFamily: greetingType.fontFamily,
                      fontSize: greetingType.fontSize,
                      lineHeight: greetingType.lineHeight,
                      color: theme.colors.onBackground,
                    }}>
                    {studentName}
                  </Text>
                )}
              </View>
              {HOME_SHOW_BELL && <HomeBellSlot />}
            </View>
            <SizedBox.Medium height />
            <AppTextField
              variant="search"
              value={query}
              onChangeText={setQuery}
              placeholder={t('screen.subject.searchPlaceholder')}
              accessibilityLabel={t('screen.subject.searchPlaceholder')}
            />
            {HOME_SHOW_CATEGORY_CHIPS && <HomeCategoryChipsSlot />}
            {HOME_SHOW_CONTINUE_LEARNING && <HomeContinueLearningSlot />}
            <SizedBox.Medium height />
            <Text
              accessibilityRole="header"
              style={{
                fontFamily: sectionType.fontFamily,
                fontSize: sectionType.fontSize,
                lineHeight: sectionType.lineHeight,
                color: theme.colors.onBackground,
              }}>
              {t('screen.subject.allCurricula')}
            </Text>
          </View>
          <CorporateSubjectGrid
            subjects={visibleSubjects}
            onPress={handleItemPress}
          />
        </View>
      </LayoutScrollView>
    );
  }

  return (
    <LayoutScrollView backgroundColor={theme.colors.surface}>
      <DefaultBackgroundImage />
      <KidsSubjectList subjects={subjects} onPress={handleItemPress} />
    </LayoutScrollView>
  );
}
