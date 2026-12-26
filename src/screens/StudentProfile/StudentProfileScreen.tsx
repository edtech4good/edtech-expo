import {
  Chip,
  Container,
  DefaultBackgroundImage,
  EyebrowText,
  LayoutScrollView,
  SizedBox,
  StudentProfileCard,
} from '@/components';
import { cardLabel } from '@/components/cardLabel';
import { useAuth, useDesign, useFont, useTypeRole } from '@/services';
import { useNavigation } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, useWindowDimensions, View } from 'react-native';
import { useTheme } from 'styled-components/native';

import { HIDE_FROM_SCREEN_READERS } from '@/components/ui/a11yHidden';

import { dateOfBirthText } from './dateOfBirth';

// Corporate detail-card row: label (muted eyebrow) + value (body text).
// A standalone component (not inline JSX) so its own useTheme/useFont calls
// stay outside the parent's hook-order constraints — same extracted-component
// pattern as LevelSelectionScreen's LessonRowSpacer.
function ProfileDetailRow({
  label,
  value,
  wraps = false,
}: {
  label: string;
  value: string;
  /** For a value that can be longer than the row: it wraps beside the label. */
  wraps?: boolean;
}) {
  const theme = useTheme();
  const bodyFont = useFont('normal', 'body');

  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        ...(wraps ? { gap: 12 } : {}),
      }}>
      <EyebrowText color={theme.colors.onSurfaceVariant}>{label}</EyebrowText>
      <Text
        style={{
          fontFamily: bodyFont,
          fontSize: 16,
          color: theme.colors.onSurface,
          ...(wraps ? { flexShrink: 1, textAlign: 'right' as const } : {}),
        }}>
        {value}
      </Text>
    </View>
  );
}

// Kids detail group: a heading, then one stop per row for a screen reader.
// The label sits above the value on a phone and beside it on a tablet.
function KidsDetailGroup({
  title,
  rows,
  isWide,
}: {
  title: string;
  rows: Array<[label: string, value: string]>;
  isWide: boolean;
}) {
  const theme = useTheme();
  const titleType = useTypeRole('cardTitle');
  const bodyType = useTypeRole('body');
  const valueFont = useFont('semi', 'body');
  const text = {
    fontSize: bodyType.fontSize,
    lineHeight: bodyType.lineHeight,
  };

  return (
    <View style={{ gap: theme.layouts.medium }}>
      <Text
        accessibilityRole="header"
        style={{
          fontFamily: titleType.fontFamily,
          fontSize: titleType.fontSize,
          lineHeight: titleType.lineHeight,
          color: theme.colors.onSurface,
          paddingBottom: theme.layouts.small,
          borderBottomWidth: theme.layouts.divider,
          borderBottomColor: theme.colors.divider,
        }}>
        {title}
      </Text>
      {rows.map(([label, value]) => (
        <View
          key={label}
          accessible
          accessibilityLabel={cardLabel(label, value)}
          style={{
            flexDirection: isWide ? 'row' : 'column',
            gap: isWide ? theme.layouts.large : 0,
          }}>
          <Text
            style={[
              text,
              {
                flex: isWide ? 1 : undefined,
                fontFamily: bodyType.fontFamily,
                color: theme.colors.onSurfaceVariant,
              },
            ]}>
            {label}
          </Text>
          <Text
            style={[
              text,
              {
                flex: isWide ? 2 : undefined,
                fontFamily: valueFont,
                color: theme.colors.onSurface,
              },
            ]}>
            {value}
          </Text>
        </View>
      ))}
    </View>
  );
}

export default function StudentProfileScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { isCorporate } = useDesign();
  const displayFont = useFont('bold', 'display');
  const navigation = useNavigation();
  const { width } = useWindowDimensions();

  const { profile } = useAuth();
  // A teacher's account has no date of birth and no "Member since", and its
  // page names the school.
  const isTeacher =
    typeof profile?.schooluserrole === 'number' && profile.schooluserrole !== 4;

  useEffect(() => {
    navigation.setOptions({ title: t('screen.profile.header') });
  }, []);

  if (isCorporate) {
    const firstName = profile?.studentfirstname ?? '';
    const lastName = profile?.studentlastname ?? '';
    const fullName = `${firstName} ${lastName}`.trim();
    // Code-point safe (not charAt) so a surrogate-pair character in a name
    // doesn't get split into a mangled half-character initial.
    const firstInitial = firstName ? Array.from(firstName)[0] : '';
    const lastInitial = lastName ? Array.from(lastName)[0] : '';
    const initials = `${firstInitial}${lastInitial}`;

    return (
      <LayoutScrollView backgroundColor={theme.colors.background}>
        <Container
          backgroundColor="transparent"
          alignItems="stretch"
          paddingLeft={theme.layouts.pageHorizontalPadding}
          paddingRight={theme.layouts.pageHorizontalPadding}
          paddingTop={theme.layouts.pageVerticalPadding}
          paddingBottom={theme.layouts.pageVerticalPadding}>
          {/* The stack header already says "Profile"; don't read it twice (F-09). */}
          <EyebrowText {...HIDE_FROM_SCREEN_READERS}>
            {t('screen.profile.header')}
          </EyebrowText>
          <SizedBox.Medium height />
          <Text
            accessibilityRole="header"
            style={{
              fontFamily: displayFont,
              fontSize: 28,
              color: theme.colors.onBackground,
            }}>
            {fullName}
          </Text>
          <SizedBox.Large height />
          <View
            style={{
              width: 96,
              height: 96,
              borderRadius: theme.radii.pill,
              backgroundColor: theme.colors.primaryLight,
              justifyContent: 'center',
              alignItems: 'center',
            }}>
            <Text
              style={{
                fontFamily: displayFont,
                fontSize: 32,
                color: theme.colors.primary,
              }}>
              {initials}
            </Text>
          </View>
          <SizedBox.Large height />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {isTeacher ? (
              <EyebrowText>{t('screen.profile.teacherIdLabel')}</EyebrowText>
            ) : null}
            <Chip label={profile?.schoolusername ?? ''} />
            {isTeacher ? null : (
              <EyebrowText>
                {`${t('screen.profile.memberSinceLabel')} · ${
                  profile?.dateofjoin ?? ''
                }`}
              </EyebrowText>
            )}
          </View>
          <SizedBox.Large height />
          <View
            style={{
              borderRadius: theme.radii.card,
              borderWidth: 1,
              borderColor: theme.colors.divider,
              backgroundColor: theme.colors.surface,
              padding: 16,
            }}>
            <EyebrowText size={10}>
              {t('screen.profile.personalDetailTitle')}
            </EyebrowText>
            <SizedBox.Medium height />
            <ProfileDetailRow
              label={t('screen.profile.firstNameLabel')}
              value={profile?.studentfirstname ?? ''}
            />
            <SizedBox.Small height />
            <ProfileDetailRow
              label={t('screen.profile.lastNameLabel')}
              value={profile?.studentlastname ?? ''}
            />
            <SizedBox.Small height />
            {isTeacher ? (
              <ProfileDetailRow
                wraps
                label={t('screen.profile.schooNameLabel')}
                value={profile?.schoolname || t('screen.profile.n/a')}
              />
            ) : (
              <ProfileDetailRow
                label={t('screen.profile.dateOfBirthLabel')}
                value={dateOfBirthText(
                  profile?.dateofbirth,
                  t('screen.profile.n/a'),
                )}
              />
            )}
            <SizedBox.Large height />
            <EyebrowText size={10}>
              {t('screen.profile.contactDetailTitle')}
            </EyebrowText>
            <SizedBox.Medium height />
            <ProfileDetailRow
              label={t('screen.profile.mobileNumberLabel')}
              value={profile?.contact || t('screen.profile.n/a')}
            />
          </View>
        </Container>
      </LayoutScrollView>
    );
  }

  const isWide = width >= theme.breakpoints.DEFAULT_MIN_WIDTH;
  const missing = t('screen.profile.n/a');
  return (
    <LayoutScrollView backgroundColor={theme.colors.surface} useScroll>
      <DefaultBackgroundImage />
      <View
        style={{
          alignSelf: 'stretch',
          flexDirection: isWide ? 'row' : 'column',
          alignItems: isWide ? 'flex-start' : 'stretch',
          gap: theme.layouts.large,
          padding: theme.layouts.large,
        }}>
        <StudentProfileCard fullWidth={!isWide} />
        {/* On white, so the text never sits on the scenery. */}
        <View
          style={{
            flex: isWide ? 1 : undefined,
            gap: theme.layouts.xlarge,
            padding: theme.layouts.large,
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.divider,
            borderWidth: theme.layouts.divider,
            borderRadius: theme.layouts.defaultRadius,
          }}>
          <KidsDetailGroup
            title={t('screen.profile.personalDetailTitle')}
            isWide={isWide}
            rows={[
              [
                t('screen.profile.firstNameLabel'),
                profile?.studentfirstname || missing,
              ],
              [
                t('screen.profile.lastNameLabel'),
                profile?.studentlastname || missing,
              ],
              isTeacher
                ? [
                    t('screen.profile.schooNameLabel'),
                    profile?.schoolname || missing,
                  ]
                : [
                    t('screen.profile.dateOfBirthLabel'),
                    dateOfBirthText(profile?.dateofbirth, missing),
                  ],
            ]}
          />
          <KidsDetailGroup
            title={t('screen.profile.contactDetailTitle')}
            isWide={isWide}
            rows={[
              [
                t('screen.profile.mobileNumberLabel'),
                profile?.contact || missing,
              ],
            ]}
          />
        </View>
      </View>
    </LayoutScrollView>
  );
}
