import { Images } from '@/assets';
import { DefaultBackgroundImage } from '@/components';
import { DECORATIVE_IMAGE } from '@/components/ui/a11yHidden';
import { DashboardCardColors } from '@/constants';
import { useDesign, useResult, useSelection } from '@/services';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import _ from 'lodash';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image } from 'react-native';

import CorporateResult from './CorporateResult';
import { resultMetaLine } from './resultMeta';
import { resultBand } from './resultBand';

/** Height of the kids picture; smaller on a short (sideways phone) window. */
const PICTURE_SIZE = 160;
const PICTURE_SIZE_COMPACT = 112;

export default function ResultScreen() {
  const { isCorporate } = useDesign();
  const { t } = useTranslation();
  const navigation = useNavigation();
  const { course, unit, lesson } = useSelection();
  // A module quiz's result is told apart by the route (see QuizScreen): it
  // belongs to a level, not to the lesson that may still be selected.
  const params = useLocalSearchParams<{ kind?: string; levelid?: string }>();
  const isLevelQuiz = params.kind === 'level';
  const { result } = useResult();
  const { hasPassed, maxScore, percentage, score } = result;

  // Kids: one animal per mount for a result that did not pass. Never a sad
  // face: the words under it are encouraging.
  const [animal] = useState(
    () => DashboardCardColors[_.random(0, DashboardCardColors.length - 1)].image,
  );

  useEffect(() => {
    navigation.setOptions({ title: t('screen.result.header') });
  }, []);

  const handleFinishPress = () => {
    if (navigation.canGoBack()) router.back();
    else if (isLevelQuiz)
      router.replace({
        pathname: '/home/levels',
        params:
          typeof params.levelid === 'string' && params.levelid
            ? { levelid: params.levelid }
            : undefined,
      });
    else
      router.replace({
        pathname: '/home/lessons',
        params: lesson ? { lessonid: lesson.lessonid } : undefined,
      });
  };

  const metaLine = resultMetaLine(
    {
      gradeName: course?.gradename,
      levelName: unit?.levelname,
      lessonName: lesson?.lessonname,
    },
    isLevelQuiz,
  );
  const shared = {
    band: resultBand(hasPassed, percentage),
    score,
    maxScore,
    percentage,
    metaLine,
    onFinish: handleFinishPress,
  };

  if (isCorporate) return <CorporateResult {...shared} />;

  // The line joins content names, which need not be in the interface's
  // language. If any shown name is Khmer, the line is set as Khmer (its font
  // also draws Latin; letter spacing would break Khmer shaping).
  const hasKhmerName = [
    course?.textLanguage?.gradename,
    unit?.textLanguage?.levelname,
    isLevelQuiz ? undefined : lesson?.textLanguage?.lessonname,
  ].includes('km');

  return (
    <CorporateResult
      {...shared}
      metaLanguage={hasKhmerName ? 'km' : undefined}
      scenery={<DefaultBackgroundImage />}
      illustration={compact => {
        const size = compact ? PICTURE_SIZE_COMPACT : PICTURE_SIZE;
        return (
          <Image
            {...DECORATIVE_IMAGE}
            testID="result-picture"
            source={hasPassed ? Images.CorrectExpression : animal}
            resizeMode="contain"
            style={{ width: size, height: size }}
          />
        );
      }}
    />
  );
}
