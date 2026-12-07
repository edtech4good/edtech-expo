import { Images } from '@/assets';
import {
  AppButton,
  Container,
  DefaultBackgroundImage,
  Expanded,
  EyebrowText,
  FilledButton,
  H3,
  H5,
  H6,
  LayoutScrollView,
  Row,
  ScoreStamp,
  SizedBox,
  StudentProfileCard,
} from '@/components';
import { DashboardCardColors } from '@/constants';
import { useDesign, useResult, useSelection } from '@/services';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import _ from 'lodash';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, View } from 'react-native';
import { useTheme } from 'styled-components/native';

import CorporateResult from './CorporateResult';
import { resultMetaLine } from './resultMeta';
import { resultBand } from './resultBand';

export default function ResultScreen() {
  const theme = useTheme();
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

  const randomizeIndex = useMemo(
    () => _.random(0, DashboardCardColors.length - 1),
    [],
  );

  const image = useMemo(
    () => (hasPassed ? Images.CorrectExpression : Images.IncorrectExpression),
    [hasPassed],
  );

  const title = useMemo(
    () =>
      hasPassed
        ? t('screen.result.passedTitle')
        : t('screen.result.failedTitle'),
    [hasPassed],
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

  if (isCorporate) {
    const metaLine = resultMetaLine(
      {
        gradeName: course?.gradename,
        levelName: unit?.levelname,
        lessonName: lesson?.lessonname,
      },
      isLevelQuiz,
    );

    return (
      <CorporateResult
        band={resultBand(hasPassed, percentage)}
        score={score}
        maxScore={maxScore}
        percentage={percentage}
        metaLine={metaLine}
        onFinish={handleFinishPress}
      />
    );
  }

  return (
    <LayoutScrollView backgroundColor={theme.colors.surface}>
      <DefaultBackgroundImage />
      <Container
        backgroundColor="transparent"
        removeHeaderSize
        paddingLeft={theme.fontSizes.h5}
        paddingBottom={theme.fontSizes.h5}
        paddingRight={theme.fontSizes.h5}
        paddingTop={theme.fontSizes.h5}>
        <Expanded flexDirection="row">
          <StudentProfileCard />
          <SizedBox width={theme.fontSizes.h5} />

          <Expanded
            paddingLeft={theme.layouts.large}
            paddingRight={theme.layouts.large}>
            <SizedBox.Large height />
            {/* {image()} */}
            <Image
              source={image}
              style={{ width: 160, maxHeight: 160, resizeMode: 'contain' }}
            />
            <SizedBox.Large height />
            <H3 fontWeight="bold">{title}</H3>
            <SizedBox.Large height />
            {/* <SizedBox.Large height /> */}
            <Row justifyContent="space-around">
              <Expanded>
                <H6 fontWeight="semi" color={theme.colors.onSurfaceVariant}>
                  {course?.gradename}
                </H6>
                <SizedBox.Large height />
                {/* <SizedBox.Large height /> */}
                <Image
                  style={{ height: 120 }}
                  resizeMethod="resize"
                  resizeMode="contain"
                  source={DashboardCardColors[randomizeIndex].image}
                />
              </Expanded>
              <Expanded>
                <H6 fontWeight="semi" color={theme.colors.onSurfaceVariant}>
                  {unit?.levelname}
                </H6>
                <SizedBox.Large height />
                <ScoreStamp score={`${percentage.toFixed(2)}%`} />
              </Expanded>
              <Expanded>
                <H6 fontWeight="semi" color={theme.colors.onSurfaceVariant}>
                  {lesson?.lessonname}
                </H6>
                <SizedBox.Large height />
                {/* <SizedBox.Large height /> */}
                <H5 fontWeight="semi">{t('screen.result.scoreLabel')}</H5>
                <SizedBox.Small height />
                <H3
                  fontWeight="semi"
                  color={theme.colors.secondary}>{`${score}/${maxScore}`}</H3>
              </Expanded>
            </Row>
          </Expanded>
        </Expanded>

        <Row>
          <Expanded flex={3} />
          <Expanded justifyContent="flex-end">
            <FilledButton onPress={handleFinishPress}>
              {t('screen.result.finishButton')}
            </FilledButton>
          </Expanded>
        </Row>
      </Container>
    </LayoutScrollView>
  );
}
