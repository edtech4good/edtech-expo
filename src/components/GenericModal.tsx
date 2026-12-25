import { View } from 'react-native';
import { useTheme } from 'styled-components/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Expanded from './layouts/Expanded';
import Row from './layouts/Row';
import FilledButton from './buttons/FilledButton';
import OutlineButton from './buttons/OutlineButton';
import AppButton from './ui/AppButton';
import { HIDE_FROM_SCREEN_READERS } from './ui/a11yHidden';
import ScrimModal from './ui/ScrimModal';
import SizedBox from './layouts/SizedBox';
import H5 from './texts/H5';
import { forwardRef, useImperativeHandle, useState } from 'react';
import { ModalHandler, ModalState } from '@/models';
import { useTranslation } from 'react-i18next';
import { useDesign } from '@/services';

interface Props {
  type?: 'inform' | 'prompt';
  isVisible?: boolean;
  onConfirm?: () => void;
  onCancel?: () => void;
}

export default forwardRef<ModalHandler, Props>(function GenericModal(
  {
    type = 'inform',
    isVisible = false,
    onCancel = () => undefined,
    onConfirm = () => undefined,
  }: Props,
  ref,
) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { isCorporate } = useDesign();
  const [{ message, visible }, setModalState] = useState<ModalState>({
    message: '',
    visible: false,
  });

  useImperativeHandle(ref, () => {
    return {
      hide() {
        setModalState(val => ({ ...val, visible: false }));
      },
      show(msg) {
        setModalState({ visible: true, message: msg });
      },
    };
  });

  const InformModalFooter = () => {
    return isCorporate ? (
      <AppButton label={t('button.ok')} onPress={onConfirm} fullWidth />
    ) : (
      <FilledButton onPress={onConfirm}>{t('button.ok')}</FilledButton>
    );
  };

  const PromptModalFooter = () => {
    if (isCorporate) {
      return (
        <Row>
          <Expanded>
            <AppButton
              label={t('button.no')}
              variant="secondary"
              onPress={onCancel}
              fullWidth
            />
          </Expanded>
          <SizedBox.Large width />
          <Expanded>
            <AppButton
              label={t('button.yes')}
              onPress={onConfirm}
              fullWidth
            />
          </Expanded>
        </Row>
      );
    }
    // Side by side; the second button takes its own line when the two texts
    // do not fit one.
    const half = { flexGrow: 1, flexShrink: 1, minWidth: 120 };
    return (
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignSelf: 'stretch',
          gap: theme.layouts.large,
        }}>
        <View style={half}>
          <OutlineButton onPress={onCancel}>{t('button.no')}</OutlineButton>
        </View>
        <View style={half}>
          <FilledButton onPress={onConfirm}>{t('button.yes')}</FilledButton>
        </View>
      </View>
    );
  };

  const ModalContentChildren = (
    <>
      {/* A picture of the message below it; the glyph reads as nothing useful. */}
      <MaterialCommunityIcons
        name="alert-circle-outline"
        size={96}
        color={theme.colors.error}
        {...HIDE_FROM_SCREEN_READERS}
      />
      <SizedBox.Large height />
      <H5 fontWeight="semi">{message}</H5>
      <SizedBox.Large height />
      <SizedBox.Large height />
      {type === 'inform' && InformModalFooter()}
      {type === 'prompt' && PromptModalFooter()}
    </>
  );

  // Android Back is the dialog's non-destructive dismiss: "No" on a prompt, the
  // one "OK" on an inform dialog. Never "Yes" (which confirms the question).
  const handleBack = type === 'prompt' ? onCancel : onConfirm;

  if (isCorporate) {
    return (
      <ScrimModal visible={visible} onRequestClose={handleBack}>
        <View
          style={{
            backgroundColor: theme.colors.surface,
            borderRadius: theme.radii.dialog,
            padding: theme.layouts.large,
            justifyContent: 'center',
            alignItems: 'center',
            flexDirection: 'column',
            minHeight: 320,
            maxWidth: 560,
            width: '90%',
          }}>
          {ModalContentChildren}
        </View>
      </ScrimModal>
    );
  }

  return (
    <ScrimModal visible={visible} onRequestClose={handleBack}>
      <View
        style={{
          backgroundColor: theme.colors.surface,
          borderRadius: theme.layouts.defaultRadius,
          padding: theme.layouts.large,
          justifyContent: 'center',
          alignItems: 'center',
          flexDirection: 'column',
          minHeight: 320,
          // Fits a phone; no wider than it was on a tablet.
          width: '90%',
          maxWidth: 528,
          alignSelf: 'center',
        }}>
        {ModalContentChildren}
      </View>
    </ScrimModal>
  );
});
