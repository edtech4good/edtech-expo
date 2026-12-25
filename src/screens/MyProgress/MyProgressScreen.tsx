import {
  useAuth,
  useAwardsOverview,
  useCertificatesOverview,
  useDesign,
  useProgressSummary,
} from '@/services';
import { useRecognition } from '@/services/recognition';
import { ScrollView, useWindowDimensions } from 'react-native';
import { useTheme } from 'styled-components/native';
import AwardsSection from './awards/AwardsSection';
import CertificatesSection from './certificates/CertificatesSection';
import MyProgressSection, {
  myProgressVariantFor,
} from './Components/MyProgressSection';

// Desktop content padding (handoff Desktop 1440x900: 36 vertical / 48
// horizontal).
const DESKTOP_PADDING_V = 36;
const DESKTOP_PADDING_H = 48;

/**
 * "My progress" page (its own route, app/(app)/(home)/progress — not part of
 * Profile), in both designs. Corporate reaches it from the phone tab bar, the
 * tablet NavRail and the desktop NavSidebar. Kids opens it from the drawer
 * menu; the drawer navigator's header bar gives the page its title and the
 * menu button.
 *
 * A ScrollView rather than LayoutScrollView + Container: Container pins
 * itself to the window height, and "View all" can grow the curriculum list
 * past it.
 */
export default function MyProgressScreen() {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const { profile } = useAuth();
  const { summary, loading, error, isStale, refresh } = useProgressSummary();
  const { isCorporate } = useDesign();
  const recognition = useRecognition();
  const awards = useAwardsOverview();
  const certificates = useCertificatesOverview();

  const variant = myProgressVariantFor(width, theme.breakpoints);
  const isDesktop = variant === 'desktop';
  const padH = isDesktop
    ? DESKTOP_PADDING_H
    : theme.layouts.pageHorizontalPadding;
  const padV = isDesktop
    ? DESKTOP_PADDING_V
    : theme.layouts.pageVerticalPadding;

  const studentName = `${profile?.studentfirstname ?? ''} ${
    profile?.studentlastname ?? ''
  }`.trim();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={{
        paddingHorizontal: padH,
        paddingVertical: padV,
      }}>
      <MyProgressSection
        summary={summary}
        loading={loading}
        error={error}
        isStale={isStale}
        onRetry={refresh}
        studentName={studentName}
        variant={variant}
        // The kids header bar already shows the title, at every width.
        showTitle={isCorporate}
      />
      {recognition && (
        <AwardsSection
          overview={awards.overview}
          seenAwardIds={awards.seenAwardIds}
          loading={awards.loading}
          error={awards.error}
          unsupported={awards.unsupported}
          isStale={awards.isStale}
          onRetry={awards.refresh}
        />
      )}
      {recognition && (
        <CertificatesSection
          overview={certificates.overview}
          seenCertificateIds={certificates.seenCertificateIds}
          studentName={studentName}
          loading={certificates.loading}
          error={certificates.error}
          unsupported={certificates.unsupported}
          isStale={certificates.isStale}
          onRetry={certificates.refresh}
        />
      )}
    </ScrollView>
  );
}
