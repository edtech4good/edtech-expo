import { MaterialIcons } from '@expo/vector-icons';
import { Text, useWindowDimensions, View } from 'react-native';

import { cardLabel } from '@/components/cardLabel';
import { HIDE_FROM_SCREEN_READERS } from '@/components/ui/a11yHidden';
import PageCard from '@/components/ui/PageCard';
import ProgressBar from '@/components/ui/ProgressBar';
import useBarHeight from '@/components/ui/useBarHeight';
import usePageText from '@/components/ui/usePageText';

import { Spoken, useSmallSize, useTextSize } from '../parts';
import type { SummaryLines } from './rows';

const ICONS = {
  stuck: 'refresh',
  inactive: 'schedule',
  not_started: 'radio-button-unchecked',
} as const;

/** Where the learner is: lessons done, when last active, and why to look. */
export default function SummaryCard({ lines }: { lines: SummaryLines }) {
  const { text, theme } = usePageText();
  const { text: whoText } = usePageText(lines.who.language);
  const small = useSmallSize();
  const body = useTextSize(14);
  const barHeight = useBarHeight();
  const { fontScale } = useWindowDimensions();
  const sentence = cardLabel(
    lines.who.text,
    lines.lessons,
    lines.percent,
    ...lines.reasons.map(r => r.text),
  );
  return (
    <PageCard padding={16}>
      <Spoken testID="teacher-learner-summary" sentence={sentence} style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
          <View
            style={{
              flexGrow: 1,
              flexShrink: 1,
              flexBasis: 150 * Math.max(1, fontScale ?? 1),
              minWidth: 0,
              gap: 4,
            }}>
            <Text style={whoText('body', 'normal', small, theme.colors.onSurfaceVariant, 18)}>
              {lines.who.text}
            </Text>
            <Text style={text('body', 'semi', 15, theme.colors.onBackground, 21)}>
              {lines.lessons}
            </Text>
            <View style={{ marginTop: 4 }}>
              <ProgressBar progress={lines.progress} height={barHeight(6)} />
            </View>
          </View>
          <Text
            testID="teacher-learner-percent"
            style={[
              text('display', 'bold', 40, theme.colors.onBackground, 44),
              { marginLeft: 'auto' },
            ]}>
            {lines.percent}
          </Text>
        </View>
        {lines.reasons.map(reason => (
          <View
            key={reason.kind}
            testID="teacher-learner-reason"
            style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
            <MaterialIcons
              {...HIDE_FROM_SCREEN_READERS}
              name={ICONS[reason.kind]}
              size={18}
              color={theme.colors.warningText}
            />
            <Text
              style={[
                text('body', 'normal', body, theme.colors.onBackground, 19),
                { flexShrink: 1 },
              ]}>
              {reason.text}
            </Text>
          </View>
        ))}
      </Spoken>
    </PageCard>
  );
}
