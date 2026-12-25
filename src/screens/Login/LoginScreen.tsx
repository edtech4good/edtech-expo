import { Images } from '@/assets';
import {
  AppButton,
  DebugDisplay,
  DefaultBackgroundImage,
  Expanded,
  EyebrowText,
  FormAppTextField,
  GenericModal,
  LayoutScrollView,
  PoweredBy,
  Row,
  SizedBox,
} from '@/components';
import { LoginPayload, ModalHandler } from '@/models';
import { useAppDispatch, useAppSelector } from '@/redux';
import {
  getGrantedStorageDirectory,
  getSelectedLanguage,
  SettingActions,
} from '@/redux/slices';
import {
  useAuth,
  useDesign,
  useFont,
  useSetting,
  useTypeRole,
} from '@/services';
import { isOnlineOnly } from '@/utils';
import { useLocalSearchParams } from 'expo-router';
import { loginErrorMessageKey } from './loginErrorMessage';
import _ from 'lodash';
import { useEffect, useRef, useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  Image,
  Platform,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from 'styled-components/native';
import {
  DECORATIVE_IMAGE,
  HIDE_FROM_SCREEN_READERS,
} from '@/components/ui/a11yHidden';

// Corporate branch's language-switch face for "ភាសាខ្មែរ" — the corporate
// Latin faces (Space Grotesk/Plus Jakarta) have no Khmer glyphs, same
// reasoning as the language chips this control replaces.
const KHMER_LABEL_FONT_FAMILY = 'NotoSansKhmerSemiBold';

// Handoff §1/v2.1: 44pt segmented English/ភាសាខ្មែរ switch, top-right,
// active segment white on `#F4F6F9`. Replaces the old two-chip row.
// role="radiogroup"/"radio" per the assignment's accessibility ask.
// `large` is the kids size: 48 high segments, 16 text, the kids button's
// corners, and an edge around the chosen one so it does not rest on colour.
function LoginLanguageSwitch({
  selectedLanguage,
  onChangeLanguage,
  large = false,
}: {
  selectedLanguage: string;
  onChangeLanguage: (lng: string) => void;
  large?: boolean;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const bodyFontFamily = useFont('semi', 'body');

  const segments: Array<{
    code: 'en' | 'km';
    label: string;
    fontFamily?: string;
    testID: string;
  }> = [
    { code: 'en', label: t('screen.login.englishOption'), testID: 'login-lang-en' },
    {
      code: 'km',
      label: t('screen.login.khmerOption'),
      fontFamily: KHMER_LABEL_FONT_FAMILY,
      testID: 'login-lang-km',
    },
  ];

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={t('screen.login.languageSwitchLabel')}
      style={{
        flexDirection: 'row',
        padding: 3,
        gap: 2,
        borderRadius: large ? theme.button.radius : theme.radii.pill,
        backgroundColor: theme.colors.surfaceVariant,
        minHeight: 44,
        alignItems: 'center',
      }}>
      {segments.map(segment => {
        const active = selectedLanguage === segment.code;
        return (
          <Pressable
            key={segment.code}
            testID={segment.testID}
            accessibilityRole="radio"
            accessibilityState={{ checked: active, selected: active }}
            // What a web screen reader is told.
            aria-checked={active}
            accessibilityLabel={segment.label}
            hitSlop={{ top: 3, bottom: 3 }}
            onPress={() => onChangeLanguage(segment.code)}
            style={{
              minHeight: large ? 48 : 38,
              paddingHorizontal: 16,
              borderRadius: large ? theme.button.radius : theme.radii.pill,
              ...(large
                ? {
                    borderWidth: 2,
                    borderColor: active ? theme.colors.primary : 'transparent',
                  }
                : null),
              justifyContent: 'center',
              alignItems: 'center',
              backgroundColor: active ? theme.colors.surface : 'transparent',
              ...(active
                ? {
                    shadowColor: theme.colors.shadow,
                    shadowOffset: { width: 0, height: 1 },
                    shadowOpacity: 1,
                    shadowRadius: 3,
                    elevation: 2,
                  }
                : null),
            }}>
            <Text
              style={{
                fontFamily: segment.fontFamily ?? bodyFontFamily,
                // Khmer glyphs read small at the English 13px used for this
                // control — v2.1 spec calls for 14px on the Khmer segment
                // label specifically; English stays 13px.
                fontSize: large ? 16 : segment.code === 'km' ? 14 : 13,
                ...(large && segment.code === 'km' ? { lineHeight: 28 } : null),
                color: active
                  ? theme.colors.onSurface
                  : theme.colors.onSurfaceVariant,
              }}>
              {segment.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// Below this window height a phone has no room for the mascot.
const KIDS_MASCOT_MIN_HEIGHT = 700;
// The logo file is 320 x 72.
const LOGO_RATIO = 72 / 320;

/**
 * The kids sign-in page. Under 768 wide: one scrolling column (language,
 * logo, form, mascot on the scenery). From 768: three columns (mascot, form,
 * empty). Must be drawn inside the form's FormProvider.
 */
function KidsLoginForm({
  selectedLanguage,
  onChangeLanguage,
  loading,
  onSubmit,
}: {
  selectedLanguage: string;
  onChangeLanguage: (lng: string) => void;
  loading: boolean;
  onSubmit: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const titleType = useTypeRole('screenTitle');
  const { width, height } = useWindowDimensions();
  const isWide = width >= theme.breakpoints.DEFAULT_MIN_WIDTH;
  const logoWidth = isWide ? 320 : Math.min(280, width - 40);

  const languageSwitch = (
    <View style={{ alignSelf: 'flex-end' }}>
      <LoginLanguageSwitch
        large
        selectedLanguage={selectedLanguage}
        onChangeLanguage={onChangeLanguage}
      />
    </View>
  );

  const form = (
    <View
      style={{
        width: '100%',
        maxWidth: 480,
        alignSelf: 'center',
        alignItems: 'stretch',
      }}>
      <Image
        {...DECORATIVE_IMAGE}
        source={Images.BrandLogo}
        resizeMethod="resize"
        resizeMode="contain"
        style={{
          alignSelf: 'center',
          width: logoWidth,
          height: logoWidth * LOGO_RATIO,
        }}
      />
      <SizedBox.Large height />
      <Text
        accessibilityRole="header"
        style={{
          fontFamily: titleType.fontFamily,
          fontSize: titleType.fontSize,
          lineHeight: titleType.lineHeight,
          color: theme.colors.onSurface,
          textAlign: 'center',
        }}>
        {t('screen.login.welcomeTitle')}
      </Text>
      <SizedBox.Large height />
      <FormAppTextField
        name="username"
        label={t('screen.login.usernameLabel')}
        rules={{
          // The i18n key: FormAppTextField translates it at render.
          required: {
            value: true,
            message: 'screen.login.usernameRequiredError',
          },
        }}
        autoCapitalize="none"
        textContentType="username"
        autoComplete="username"
        testID="login-username"
        errorTestID="login-error-username"
      />
      <SizedBox.Medium height />
      <FormAppTextField
        name="password"
        label={t('screen.login.passwordLabel')}
        secureTextEntry
        rules={{
          required: {
            value: true,
            message: 'screen.login.passwordRequiredError',
          },
        }}
        textContentType="password"
        autoComplete="password"
        testID="login-password"
        errorTestID="login-error-password"
      />
      <SizedBox.Large height />
      <AppButton
        label={t('screen.login.loginButton')}
        loading={loading}
        fullWidth
        testID="login-submit"
        onPress={onSubmit}
      />
    </View>
  );

  // The powered-by mark is a picture of words that carry no action. It has its
  // own strip under the page, so it can never lie over the form.
  const poweredBy = (
    <View
      {...HIDE_FROM_SCREEN_READERS}
      pointerEvents="none"
      style={{ height: 60, alignSelf: 'stretch' }}>
      <PoweredBy />
    </View>
  );

  const paddingTop = 20 + (Platform.OS === 'android' ? insets.top : 0);

  if (isWide) {
    return (
      <>
        <DefaultBackgroundImage />
        <View
          style={{
            flexGrow: 1,
            alignSelf: 'stretch',
            flexDirection: 'row',
            paddingTop,
            paddingBottom: 20,
          }}>
          <View
            style={{
              flex: 1,
              justifyContent: 'flex-end',
              alignItems: 'flex-end',
              paddingRight: theme.layouts.defaultComponentSize,
              paddingBottom: theme.layouts.defaultComponentSize,
            }}>
            <Image
              {...DECORATIVE_IMAGE}
              resizeMethod="resize"
              resizeMode="contain"
              source={Images.DefaultCharacter}
            />
          </View>
          <View
            style={{
              flex: 1,
              maxWidth: 480,
              minWidth: 320,
              justifyContent: 'center',
              gap: theme.layouts.large,
            }}>
            {languageSwitch}
            {form}
          </View>
          <View style={{ flex: 1 }} />
        </View>
        {poweredBy}
      </>
    );
  }

  return (
    <>
      <DefaultBackgroundImage />
      <View
        style={{
          flexGrow: 1,
          alignSelf: 'stretch',
          paddingHorizontal: 20,
          paddingTop,
          paddingBottom: 20 + (Platform.OS === 'android' ? insets.bottom : 0),
          gap: theme.layouts.large,
        }}>
        {languageSwitch}
        {form}
        <View style={{ marginTop: 'auto', alignItems: 'center' }}>
          {height >= KIDS_MASCOT_MIN_HEIGHT && (
            <Image
              {...DECORATIVE_IMAGE}
              resizeMethod="resize"
              resizeMode="contain"
              source={Images.DefaultCharacter}
              style={{ width: 140, height: 140 }}
            />
          )}
        </View>
        {poweredBy}
      </View>
    </>
  );
}

interface Props {
  isTeacher?: boolean;
  devUsername?: string;
  devPassword?: string;
}

export default function LoginScreen({ devPassword, devUsername }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const { isCorporate } = useDesign();
  const selectedLanguage = useAppSelector(getSelectedLanguage);
  const displayFont = useFont('bold', 'display');
  const bodyFont = useFont('normal', 'body');
  const {
    login,
    isLogginIn,
    error,
    resetError,
    errorStatus,
    errorCode,
    errorMessage,
    errorProblem,
  } = useAuth();
  const { isLoggedOut } = useLocalSearchParams();
  const { requestStoragePermission, updateResourcePath } = useSetting();
  const grantedDirectory = useAppSelector(getGrantedStorageDirectory);

  const methods = useForm<LoginPayload>({
    defaultValues: {
      username: __DEV__ ? devUsername : '',
      password: __DEV__ ? devPassword : '',
    },
  });

  const modalRef = useRef<ModalHandler>(null);

  useEffect(() => {
    // console.log('Granted Directory: ', grantedDirectory);
    // Online mode (MIV/DCRS phone app) has no local content directory and
    // must never trigger Android's Storage Access Framework folder picker —
    // that flow exists only for the offline/Raspberry-Pi kiosk mode.
    if (isOnlineOnly() || !_.isEmpty(grantedDirectory)) return;
    handleStorageDirectory();
  }, []);

  useEffect(() => {
    if (!isLoggedOut || !modalRef.current) return;
    modalRef.current.show(t('screen.login.sessionExpiredMessage'));
  }, [isLoggedOut]);

  // A 400 is "wrong credentials" only when it's actually the server's
  // wrong-credentials failure, not any 400. edtech-lms-rpi-api#75 (merged)
  // added a `code: 'LOGIN_FAILED'` to that response body; the legacy
  // "User/Password not matching" text-only check remains for an older
  // student API build (e.g. a classroom Pi that hasn't picked up #75 yet)
  // that still sends no `code` and puts the message in `errormessage` (see
  // Api.ts's responseTransform), so both shapes are checked here. Any
  // other 400 falls through to the modal below, same as every non-400
  // failure.
  const isWrongCredentialsError =
    errorStatus === 400 &&
    (errorCode === 'LOGIN_FAILED' ||
      (!errorCode && /User\/Password not matching/.test(errorMessage ?? '')));

  useEffect(() => {
    if (error === '' || !modalRef.current) return;
    // Wrong credentials are shown as the field-level error state (see the
    // effect below) instead of the modal. Every other failure —
    // network/unreachable, 5xx, 429, and non-credential 400s — keeps the
    // modal here.
    if (isWrongCredentialsError) return;
    // A 429 and a request that got no response at all both carry text
    // that isn't fit for this modal (axios' "Request failed with status
    // code 429"; Api.ts's English developer hint) — show the localized
    // friendly copy instead, for both themes.
    const messageKey = loginErrorMessageKey({
      status: errorStatus,
      problem: errorProblem,
    });
    modalRef.current.show(messageKey ? t(messageKey) : error);
  }, [error, errorStatus, errorProblem, isWrongCredentialsError, t]);

  // rpi-api's wrong-credentials failure becomes the handoff's combined field
  // error state instead of the modal above — both
  // fields get the 2px error border, but the message renders once, under
  // password (AppTextField's `showErrorBorder` border-only field lets
  // username carry the border with no message of its own). react-hook-form
  // clears these the same way it clears any other field error: the next
  // submit re-validates `required`, and since both fields still hold text,
  // that revalidation clears them before `handleLogin` re-runs.
  //
  // The i18n KEY is stored here, not a translated string — storing the
  // translated text would freeze it at whatever language was active when
  // the error first fired, same bug the required-field messages had
  // (FormAppTextField translates it at render; see its doc comment).
  const [wrongCredentialsErrorKey, setWrongCredentialsErrorKey] = useState<
    string | undefined
  >(undefined);

  useEffect(() => {
    if (error === '' || !isWrongCredentialsError) {
      setWrongCredentialsErrorKey(undefined);
      return;
    }
    setWrongCredentialsErrorKey('screen.login.invalidCredentialsError');
  }, [error, isWrongCredentialsError]);

  // Once the learner edits either field, the wrong-credentials state is
  // over: drop the key so it can't be re-applied later. Both fields'
  // server errors go together — it's one combined error, and leaving the
  // password half behind would leave a stale error on a field the learner
  // already corrected. Only `type === 'change'` counts (a user keystroke
  // through useController's onChange); setValue/reset don't carry it, and
  // setError emits no `values`, so RHF 7.88's watch(callback) never fires
  // for it.
  useEffect(() => {
    if (!wrongCredentialsErrorKey) return;
    const subscription = methods.watch((_values, { type }) => {
      if (type !== 'change') return;
      (['username', 'password'] as const).forEach((name) => {
        if (methods.getFieldState(name).error?.type === 'server') {
          methods.clearErrors(name);
        }
      });
      setWrongCredentialsErrorKey(undefined);
    });
    return () => subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wrongCredentialsErrorKey]);

  // Pushes the (untranslated) key into react-hook-form as the combined
  // error state: both fields get the 2px error border, but the message
  // renders once, under password (username's empty message carries the
  // border only — see FormAppTextField's doc comment). No `t` dependency
  // here and no re-push needed on a language switch: FormAppTextField
  // translates whatever key is stored at render time, so it re-translates
  // for free the moment `useTranslation()` re-renders it.
  useEffect(() => {
    if (!wrongCredentialsErrorKey) return;
    methods.setError('username', { type: 'server', message: '' });
    methods.setError('password', {
      type: 'server',
      message: wrongCredentialsErrorKey,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wrongCredentialsErrorKey]);

  const handleStorageDirectory = async () => {
    await requestStoragePermission();
    await updateResourcePath();
  };

  const handleLogin = async (data: LoginPayload) => {
    login(data);
  };

  const handleChangeLanguage = (lng: string) => {
    // i18next.changeLanguage(lng);
    dispatch(SettingActions.changeLanguageAction(lng));
  };

  const handleCloseModal = () => {
    // Clear the error state the modal-visibility effect above reads —
    // otherwise a later language switch changes `t`'s identity, re-runs
    // that effect while `error` is still non-empty, and the modal that was
    // just dismissed pops back up (reported against both kids and
    // corporate themes).
    resetError();
    if (!modalRef.current) return;
    modalRef.current.hide();
  };

  if (isCorporate) {
    // Corporate layout per the v2.1 handoff (§1 Login): white page, 28px
    // horizontal padding, top-right language segmented switch, a
    // vertically-centered left-aligned stack (logo → "Welcome back" →
    // subcopy → labelled username/password → primary pill), and a footer
    // pinned to the bottom. "Use company SSO" and "Forgot password?" are
    // omitted — no backend for either (Bucket C in
    // docs/corporate-design-per-school.md; also dropped from v2.1's own
    // login spec). The logo slot shows the EdTech lockup — brandingconfig
    // (useBrandingRefresh) only resolves post-login from profile.schoolname,
    // so there's nothing to key a per-school swap off of on this screen yet.
    // v2.1 type scale differs by language: Khmer's taller glyphs/diacritics
    // need more line-height than the Latin numbers below give them. English
    // visuals (Space Grotesk 30, 14/22 subtitle) are unchanged.
    const isKhmer = selectedLanguage === 'km';

    return (
      <LayoutScrollView
        backgroundColor={theme.colors.background}
        useScroll
        footer={
          <Row
            justifyContent="center"
            paddingBottom={
              Platform.OS === 'android' ? 20 + insets.bottom : 20
            }
            paddingLeft={28}
            paddingRight={28}>
            <EyebrowText size={9} style={{ textAlign: 'center' }}>
              {t('screen.login.poweredByFooter')}
            </EyebrowText>
          </Row>
        }>
        <FormProvider {...methods}>
          <View style={{ flex: 1, width: '100%', paddingHorizontal: 28 }}>
            <Row
              justifyContent="flex-end"
              // SafeAreaView (LayoutScrollView) only applies top insets on
              // iOS; on Android the status bar overlaps this row unless we
              // add insets.top ourselves (uiautomator showed the switch's
              // bounds at y 44-113px, under the status bar, untappable).
              paddingTop={Platform.OS === 'android' ? 8 + insets.top : 8}>
              <LoginLanguageSwitch
                selectedLanguage={selectedLanguage}
                onChangeLanguage={handleChangeLanguage}
              />
            </Row>
            <Expanded justifyContent="center" alignItems="flex-start">
              <View
                style={{ width: '100%', maxWidth: 480, alignSelf: 'center' }}>
                <Image
                  {...DECORATIVE_IMAGE}
                  source={Images.BrandLogo}
                  resizeMethod="resize"
                  resizeMode="contain"
                  style={{ alignSelf: 'flex-start', width: 160, height: 40 }}
                />
                <SizedBox.Large height />
                <Text
                  accessibilityRole="header"
                  style={{
                    fontFamily: displayFont,
                    fontSize: isKhmer ? 26 : 30,
                    lineHeight: isKhmer ? 44 : 34.5,
                    color: theme.colors.onBackground,
                    textAlign: 'left',
                  }}>
                  {t('screen.login.welcomeTitle')}
                </Text>
                <SizedBox.Small height />
                <Text
                  style={{
                    fontFamily: bodyFont,
                    fontSize: 14,
                    lineHeight: isKhmer ? 26 : 22,
                    color: theme.colors.onSurfaceVariant,
                    textAlign: 'left',
                  }}>
                  {t('screen.login.welcomeSubtitle')}
                </Text>
                <SizedBox.Large height />
                <FormAppTextField
                  name="username"
                  label={t('screen.login.usernameLabel')}
                  rules={{
                    // The message is the i18n KEY, not translated text —
                    // FormAppTextField translates it at render (see its
                    // doc comment), so it re-translates on a language
                    // switch instead of freezing in whatever language was
                    // active when the `required` validation fired.
                    required: {
                      value: true,
                      message: 'screen.login.usernameRequiredError',
                    },
                  }}
                  autoCapitalize="none"
                  textContentType="username"
                  autoComplete="username"
                  testID="login-username"
                  errorTestID="login-error-username"
                />
                <SizedBox.Medium height />
                <FormAppTextField
                  name="password"
                  label={t('screen.login.passwordLabel')}
                  secureTextEntry
                  rules={{
                    // Same i18n-key rule as username above.
                    required: {
                      value: true,
                      message: 'screen.login.passwordRequiredError',
                    },
                  }}
                  textContentType="password"
                  autoComplete="password"
                  testID="login-password"
                  errorTestID="login-error-password"
                />
                <SizedBox.Large height />
                <AppButton
                  label={t('screen.login.signInButton')}
                  loading={isLogginIn}
                  fullWidth
                  testID="login-submit"
                  onPress={methods.handleSubmit(handleLogin)}
                />
              </View>
            </Expanded>
          </View>
        </FormProvider>
        <GenericModal ref={modalRef} onConfirm={handleCloseModal} />
        {__DEV__ && <DebugDisplay />}
      </LayoutScrollView>
    );
  }

  return (
    <LayoutScrollView backgroundColor={theme.colors.surface} useScroll>
      <FormProvider {...methods}>
        <KidsLoginForm
          selectedLanguage={selectedLanguage}
          onChangeLanguage={handleChangeLanguage}
          loading={isLogginIn}
          onSubmit={methods.handleSubmit(handleLogin)}
        />
      </FormProvider>
      <GenericModal ref={modalRef} onConfirm={handleCloseModal} />
      {__DEV__ && <DebugDisplay />}
    </LayoutScrollView>
  );
}
