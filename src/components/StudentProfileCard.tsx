import { useTheme } from 'styled-components/native';
import Column from './layouts/Column';
import { Image } from 'react-native';
import { Images } from '@/assets';
import { Images as EdtechImages } from '@/assets_edtech';
import Divider from './layouts/Divider';
import SH3 from './texts/SH3';
import SizedBox from './layouts/SizedBox';
import { useAuth } from '@/services';
import H4 from './texts/H4';
import H6 from './texts/H6';
import { useTranslation } from 'react-i18next';
import { cardLabel } from './cardLabel';
import { DECORATIVE_IMAGE } from './ui/a11yHidden';

export default function StudentProfileCard({
  fullWidth = false,
}: {
  /** Fill the parent's width (the profile on a phone). */
  fullWidth?: boolean;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { profile } = useAuth();
  const name = [profile?.studentfirstname, profile?.studentlastname]
    .filter(Boolean)
    .join(' ');
  const hi = t('screen.profile.hiLabel');
  const greeting = name ? `${hi} ${name}!` : `${hi}!`;
  const studentId = profile?.schoolusername ?? '';
  const memberSince = profile?.dateofjoin || t('screen.profile.n/a');
  // A teacher has the grown deer and no "Member since".
  const isTeacher =
    typeof profile?.schooluserrole === 'number' && profile.schooluserrole !== 4;
  const idLabel = t(
    isTeacher
      ? 'screen.profile.teacherIdLabel'
      : 'screen.profile.studentIdLabel',
  );

  return (
    <Column
      borderRadius={theme.layouts.defaultRadius}
      backgroundColor={theme.colors.surface}
      accessible
      accessibilityLabel={cardLabel(
        greeting,
        studentId && `${idLabel}: ${studentId}`,
        isTeacher
          ? undefined
          : `${t('screen.profile.memberSinceLabel')}: ${memberSince}`,
      )}
      style={{
        // 280 wide, or less where the parent is narrower.
        width: fullWidth ? '100%' : 280,
        maxWidth: '100%',
        borderWidth: theme.layouts.divider,
        borderColor: theme.colors.divider,
        padding: theme.layouts.large,
      }}>
      <Image
        {...DECORATIVE_IMAGE}
        source={isTeacher ? EdtechImages.SampleProfile : Images.Profile}
        style={{ width: 180, height: 180 }}
      />
      <SizedBox.Large height />
      <H4>{greeting}</H4>
      <Divider color={theme.colors.divider} height={theme.layouts.large} />
      <SH3 color={theme.colors.onSurfaceVariant}>
        {idLabel}
      </SH3>
      <H6 fontWeight="bold">{studentId}</H6>
      {isTeacher ? null : (
        <>
          <Divider color={theme.colors.divider} height={theme.layouts.large} />
          <SH3 color={theme.colors.onSurfaceVariant}>
            {t('screen.profile.memberSinceLabel')}
          </SH3>
          <H6 fontWeight="bold">{memberSince}</H6>
        </>
      )}
    </Column>
  );
}
