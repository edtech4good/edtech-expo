import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from 'styled-components/native';

import { useAuth, useTypeRole } from '@/services';

import AppButton from './AppButton';
import ScrimModal from './ScrimModal';

export interface LogoutConfirmDialogProps {
  visible: boolean;
  /** Cancel, Android Back and a tap outside the card: keep the session. */
  onCancel: () => void;
  /** "Log out": end the session. */
  onConfirm: () => void;
}

/**
 * "Log out?" confirmation, in the corporate style (A-15, decision C). Android
 * Back means Cancel, never Log out (ScrimModal's `onRequestClose` is the
 * non-destructive dismiss). The title is a heading and the first thing the
 * dialog window announces; both buttons carry their visible words as names.
 */
export function LogoutConfirmDialog({
  visible,
  onCancel,
  onConfirm,
}: LogoutConfirmDialogProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const titleType = useTypeRole('cardTitle');
  const bodyType = useTypeRole('body');

  return (
    <ScrimModal visible={visible} onRequestClose={onCancel}>
      {/* A tap on the veil means Cancel. Screen-reader users have Cancel and
          Back, so this is out of their reading order. */}
      <Pressable
        testID="logout-scrim"
        accessible={false}
        importantForAccessibility="no"
        style={StyleSheet.absoluteFill}
        onPress={onCancel}
      />
      <View
        style={{
          backgroundColor: theme.colors.surface,
          borderRadius: theme.radii.dialog,
          padding: theme.layouts.large,
          maxWidth: 560,
          width: '90%',
          alignSelf: 'center',
          gap: 12,
        }}>
        <Text
          accessibilityRole="header"
          style={{
            fontFamily: titleType.fontFamily,
            fontSize: titleType.fontSize,
            lineHeight: titleType.lineHeight,
            color: theme.colors.onSurface,
          }}>
          {t('screen.profile.logoutConfirmTitle')}
        </Text>
        <Text
          style={{
            fontFamily: bodyType.fontFamily,
            fontSize: bodyType.fontSize,
            lineHeight: bodyType.lineHeight,
            color: theme.colors.onSurfaceVariant,
          }}>
          {t('screen.profile.logoutConfirmMessage')}
        </Text>
        <View style={{ flexDirection: 'row', gap: theme.layouts.medium, marginTop: 12 }}>
          <View style={{ flex: 1 }}>
            <AppButton
              label={t('button.cancel')}
              variant="secondary"
              onPress={onCancel}
              fullWidth
              testID="logout-cancel"
            />
          </View>
          <View style={{ flex: 1 }}>
            <AppButton
              label={t('drawer.logout')}
              variant="destructive"
              onPress={onConfirm}
              fullWidth
              testID="logout-confirm"
            />
          </View>
        </View>
      </View>
    </ScrimModal>
  );
}

/**
 * Every corporate sign-out control calls `requestLogout` and renders
 * `logoutDialog` once. Pressing the control only opens the dialog; the session
 * ends on "Log out" alone.
 */
export default function useConfirmedLogout() {
  const { logout } = useAuth();
  const [open, setOpen] = useState(false);

  const requestLogout = useCallback(() => setOpen(true), []);
  const cancel = useCallback(() => setOpen(false), []);
  const confirm = useCallback(() => {
    setOpen(false);
    logout();
  }, [logout]);

  return {
    requestLogout,
    logoutDialog: (
      <LogoutConfirmDialog visible={open} onCancel={cancel} onConfirm={confirm} />
    ),
  };
}
