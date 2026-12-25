import {
  CorporateCardGrid,
  DefaultBackgroundImage,
  LayoutScrollView,
  ProgressCard,
  SizedBox,
} from '@/components';
import useKidsGrid from '@/components/useKidsGrid';
import { useEffect } from 'react';
import ContentUnavailable from '@/components/ui/ContentUnavailable';
import { goBackOrHome } from '@/screens/goBackOrHome';
import { useTheme } from 'styled-components/native';
import { ModulePictures, ProgressCardColors } from '@/constants';
import { FlatList } from 'react-native';
import { KeyExtractorHelper, getRemoteResourceUrl } from '@/utils';
import { useDesign, useProgressSummary } from '@/services';
import {
  Redirect,
  router,
  useLocalSearchParams,
  useNavigation,
} from 'expo-router';
import { useUnit } from '@/services';
import { useAppSelector } from '@/redux';
import { getSelectedCourse } from '@/redux/slices';
import { Unit, findLevelProgress } from '@/models';
import { useTranslation } from 'react-i18next';

// Corporate level cards. Each card's % pill and bar come from the same
// progress summary as My progress / Home (lessons completed / all lessons in
// the level), matched by levelid. No summary row (not loaded yet, or the API
// build predates the grades breakdown) means no pill and no bar; the
// server's points-based `unit.progress` is no longer shown. Its own
// component so the summary fetch only runs once the grid is shown.
function CorporateUnitGrid({
  units,
  onPress,
}: {
  units: Unit[];
  onPress: (unit: Unit) => void;
}) {
  const { summary } = useProgressSummary();
  const curricula = summary?.curricula ?? [];

  return (
    <CorporateCardGrid
      items={units.map(unit => {
        const remoteUrl = getRemoteResourceUrl(`level-${unit.levelid}.jpg`);
        const level = findLevelProgress(curricula, unit.levelid);
        return {
          key: unit.levelid,
          title: unit.levelname,
          titleLanguage: unit.textLanguage?.levelname,
          meta: unit.leveldescription,
          metaLanguage: unit.textLanguage?.leveldescription,
          progress: level === undefined ? undefined : level.percent / 100,
          imageSource: remoteUrl ? { uri: remoteUrl } : undefined,
          onPress: () => onPress(unit),
        };
      })}
    />
  );
}

// Kids module cards: the same percent as My progress and the corporate grid,
// from the progress summary. No summary row means no line and no bar. Its own
// component so the summary is only fetched once the list is shown.
function KidsUnitList({
  units,
  onPress,
}: {
  units: Unit[];
  onPress: (unit: Unit) => void;
}) {
  const { summary } = useProgressSummary();
  const curricula = summary?.curricula ?? [];
  const numOfColumn = useKidsGrid('progress').columns;

  const renderItemSeparator = () => <SizedBox.Large height />;

  const renderItem = ({ item, index }: { item: Unit; index: number }) => {
    return (
      <ProgressCard
        themeIndex={index % ProgressCardColors.length}
        image={ModulePictures[index % ModulePictures.length]}
        uploadedImage={getRemoteResourceUrl(`level-${item.levelid}.jpg`)}
        title={item.levelname}
        titleLanguage={item.textLanguage?.levelname}
        description={item.leveldescription}
        descriptionLanguage={item.textLanguage?.leveldescription}
        progress={findLevelProgress(curricula, item.levelid)?.percent}
        onPress={() => onPress(item)}
      />
    );
  };

  return (
    <FlatList
      key={numOfColumn}
      style={{ flex: 1, width: '100%' }}
      numColumns={numOfColumn}
      data={units}
      // The summary can arrive after the cards are drawn.
      extraData={summary}
      ListHeaderComponent={renderItemSeparator}
      renderItem={renderItem}
      keyExtractor={KeyExtractorHelper}
      showsVerticalScrollIndicator={false}
    />
  );
}

export default function UnitSelectionScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { isCorporate } = useDesign();
  const navigation = useNavigation();
  const params = useLocalSearchParams<{ gradeid?: string }>();
  const selectedCourse = useAppSelector(getSelectedCourse);
  // The URL param survives a browser reload on web; the redux selection covers
  // native, where navigate() is not always given params by older code paths.
  const gradeId =
    (typeof params.gradeid === 'string' && params.gradeid) ||
    selectedCourse?.gradeid ||
    '';
  const { fetch, units, selectUnit, clear, unavailable } = useUnit(gradeId);

  useEffect(() => {
    navigation.setOptions({ title: t('screen.unit.header') });
  }, []);

  useEffect(() => {
    if (!gradeId) return;
    fetch();
    return () => {
      clear();
    };
  }, [gradeId]);

  const handleItemPress = async (unit: Unit) => {
    await selectUnit(unit);
    router.navigate({
      pathname: '/home/levels',
      params: { levelid: unit.levelid },
    });
  };

  if (!gradeId) return <Redirect href="/home/subjects" />;

  if (unavailable)
    return (
      <ContentUnavailable
        reason={unavailable}
        onBack={() => goBackOrHome(navigation)}
        onRetry={() => fetch()}
      />
    );

  if (isCorporate) {
    return (
      <LayoutScrollView backgroundColor={theme.colors.background}>
        <CorporateUnitGrid units={units} onPress={handleItemPress} />
      </LayoutScrollView>
    );
  }

  return (
    <LayoutScrollView backgroundColor={theme.colors.surface}>
      <DefaultBackgroundImage />
      <KidsUnitList units={units} onPress={handleItemPress} />
    </LayoutScrollView>
  );
}
