import { Images } from '@/assets';
import {
  AppButton,
  Column,
  FilledButton,
  H3,
  H4,
  SizedBox,
} from '@/components';
import { DECORATIVE_IMAGE } from '@/components/ui/a11yHidden';
import { useDesign } from '@/services';
import { useScreenDimension } from '@/services';
import { Image } from 'expo-image';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useTheme } from 'styled-components/native';

export interface CustomMessage {
  correctMessage?: string;
  incorrectMessage?: string;
}

interface Props {
  isCorrect: boolean;
  showAnswer?: boolean;
  customMessages?: CustomMessage;
  onPress?: () => void;
}

export default function ResultPopUp({
  isCorrect = false,
  showAnswer = false,
  onPress = () => undefined,
  customMessages,
}: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { isCorporate } = useDesign();
  const { windowWidth } = useScreenDimension();

  const correctMessage = useMemo(
    () => customMessages?.correctMessage || t('screen.practice.correctMessage'),
    [customMessages, t],
  );

  const incorrectMessage = useMemo(
    () =>
      customMessages?.incorrectMessage || t('screen.practice.incorrectMessage'),
    [customMessages, t],
  );

  const header = useMemo(
    () =>
      isCorrect
        ? t('screen.practice.correctTitle')
        : t('screen.practice.incorrectTitle'),
    [isCorrect, t],
  );

  const description = useMemo(
    () => (isCorrect ? correctMessage : incorrectMessage),
    [isCorrect, correctMessage, incorrectMessage],
  );

  const image = useMemo(
    () => (isCorrect ? Images.WellDone : Images.TryAgain),
    [isCorrect],
  );

  const buttonText = useMemo(
    () =>
      showAnswer
        ? t('screen.practice.showAnswerButton')
        : t('screen.practice.incorrectButton'),
    [isCorrect, t],
  );

  const displayButtonText = useMemo(
    () => (isCorrect ? t('screen.practice.correctButton') : buttonText),
    [buttonText, isCorrect, t],
  );

  return (
    <View
      style={{
        flexDirection: 'column',
        borderRadius: isCorporate
          ? theme.radii.dialog
          : theme.layouts.defaultRadius,
        padding: theme.layouts.large * 2,
        backgroundColor: theme.colors.surface,
        justifyContent: 'center',
        alignItems: 'center',
        ...(isCorporate
          ? { width: windowWidth / 3, minWidth: 356 }
          : { width: '90%' as const, alignSelf: 'center' as const }),
        maxWidth: 500,
      }}>
      <H3 fontWeight="semi" color={theme.colors.primary}>
        {header}
      </H3>
      <H4>{description}</H4>
      <SizedBox.Large height />
      <SizedBox.Large height />
      <SizedBox.Large height />
      {!isCorporate && (
        <>
          {/* {image()} */}
          <Image
            {...DECORATIVE_IMAGE}
            source={image}
            style={{ width: 160, height: 160, resizeMode: 'contain' }}
          />
          <SizedBox.Large height />
          <SizedBox.Large height />
          <SizedBox.Large height />
        </>
      )}
      {isCorporate ? (
        <AppButton label={displayButtonText} onPress={onPress} fullWidth />
      ) : (
        <FilledButton onPress={onPress}>{displayButtonText}</FilledButton>
      )}
    </View>
  );
}
