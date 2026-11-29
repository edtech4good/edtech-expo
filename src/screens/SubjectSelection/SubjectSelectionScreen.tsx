import {
  AppTextField,
  CorporateCardGrid,
  DashboardCard,
  DefaultBackgroundImage,
  EyebrowText,
  LayoutScrollView,
  SizedBox,
} from '@/components';
import { router, useNavigation } from 'expo-router';
import { useEffect, useState } from 'react';
import { DashboardCardColors } from '@/constants';
import { useTheme } from 'styled-components/native';
import { FlatList, Text, View, useWindowDimensions } from 'react-native';
import {
  useAuth,
  useBreakpoint,
  useDesign,
  useProgressSummary,
  useTypeRole,
} from '@/services';
import { KeyExtractorHelper, getRemoteResourceUrl } from '@/utils';
import { useSubject } from '@/services';
import { CurriculumProgressRow, Subject } from '@/models';
import { useTranslation } from 'react-i18next';
import { matchesContentText } from '@/i18n/contentText';

// Corporate curricula grid. Each card's % pill and bar come from the same
// progress summary as My progress (lessons completed / all lessons in the
// curriculum), matched by curriculumid. No summary row (not loaded yet, or
// not enrolled) means no pill and no bar; the server's points-based
// `subject.progress` is no longer shown. Its own component so the summary
// fetch only runs on the corporate branch.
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

export default function CourseSelectionScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const { t } = useTranslation();
  const { isCorporate } = useDesign();
  const { profile } = useAuth();
  // Home greeting name — README §2 "Space Grotesk 700 20px name" matches
  // the 'cardTitle' role (design v2.1 Khmer type scale) exactly.
  const greetingType = useTypeRole('cardTitle');
  const [query, setQuery] = useState('');
  const { fetch, subjects, selectSubject } = useSubject();

  const { width } = useWindowDimensions();
  const numOfColumn = useBreakpoint({
    mobile: 2,
    phablet: 3,
    tablet: 5,
    desktop: Math.floor(
      (width - theme.layouts.large) / (227 + theme.layouts.large),
    ),
  });
  useEffect(() => {
    navigation.setOptions({ title: t('screen.subject.header') });
  }, []);

  useEffect(() => {
    fetch();
  }, []);

  const handleItemPress = async (cur: Subject) => {
    await selectSubject(cur);
    router.navigate({
      pathname: '/home/courses',
      params: { curriculumid: cur.curriculumid },
    });
  };

  const renderItemSeparator = () => <SizedBox.Large height />;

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
              paddingVertical: theme.layouts.pageVerticalPadding,
            }}>
            <EyebrowText size={10} color={theme.colors.primary}>
              {t('screen.subject.greeting')}
            </EyebrowText>
            {studentName !== '' && (
              <Text
                style={{
                  marginTop: 4,
                  fontFamily: greetingType.fontFamily,
                  fontSize: greetingType.fontSize,
                  lineHeight: greetingType.lineHeight,
                  color: theme.colors.onBackground,
                }}>
                {studentName}
              </Text>
            )}
            <SizedBox.Medium height />
            <AppTextField
              variant="search"
              value={query}
              onChangeText={setQuery}
              placeholder={t('screen.subject.searchPlaceholder')}
              accessibilityLabel={t('screen.subject.searchPlaceholder')}
            />
          </View>
          <CorporateSubjectGrid
            subjects={visibleSubjects}
            onPress={handleItemPress}
          />
        </View>
      </LayoutScrollView>
    );
  }

  const renderItem = ({ item, index }: { item: Subject; index: number }) => {
    const imageIndex = index % DashboardCardColors.length;
    return (
      <DashboardCard
        themeIndex={imageIndex}
        title={item.curriculumname}
        description={item.curriculumdescription}
        onPress={() => handleItemPress(item)}
      />
    );
  };

  return (
    <LayoutScrollView backgroundColor={theme.colors.surface}>
      <DefaultBackgroundImage />
      <FlatList
        key={numOfColumn}
        style={{ flex: 1, width: '100%' }}
        contentContainerStyle={{
          justifyContent: 'flex-start',
          alignItems: 'flex-start',
        }}
        data={subjects}
        numColumns={numOfColumn}
        ListHeaderComponent={renderItemSeparator}
        renderItem={renderItem}
        keyExtractor={KeyExtractorHelper}
      />
    </LayoutScrollView>
  );
}
