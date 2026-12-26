import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import usePageText from '@/components/ui/usePageText';
import type { TeacherLearnerAnswer } from '@/models';
import { useAppSelector } from '@/redux';
import { getSelectedLanguage } from '@/redux/slices';
import { useTeacherLearner } from '@/services';

import EarnedList from './learner/EarnedList';
import LearnerSkeleton from './learner/LearnerSkeleton';
import ModuleList from './learner/ModuleList';
import QuizList from './learner/QuizList';
import { awardRows, certificateRows, moduleGroups, quizRows, summaryLines } from './learner/rows';
import SummaryCard from './learner/SummaryCard';
import useLearnerTitle from './learner/useLearnerTitle';
import { TeacherPage, usePageFrame, useSmallSize } from './parts';
import { useTeacherBack } from './TeacherBackButton';

function LearnerContent({ data, now }: { data: TeacherLearnerAnswer; now: Date }) {
  const { t } = useTranslation();
  const language = useAppSelector(getSelectedLanguage);
  const { wide } = usePageFrame();
  const { text, theme } = usePageText();
  const small = useSmallSize();
  const column = wide ? ({ flex: 1, minWidth: 0, gap: 18 } as const) : ({ gap: 14 } as const);
  return (
    <>
      <SummaryCard lines={summaryLines(data, now, t, language)} />
      <View
        testID="teacher-learner-columns"
        style={wide ? { flexDirection: 'row', alignItems: 'flex-start', gap: 18 } : { gap: 14 }}>
        <View style={column}>
          <ModuleList groups={moduleGroups(data.modules, data.quizzes, t, language)} />
        </View>
        <View style={column}>
          <QuizList rows={quizRows(data, now, t, language)} />
          <EarnedList
            testID="teacher-learner-awards"
            title={t('awards.title')}
            rows={awardRows(data.awards, t, language)}
            icon="emoji-events"
          />
          <EarnedList
            testID="teacher-learner-certificates"
            title={t('certificates.title')}
            rows={certificateRows(data.certificates, t, language)}
            icon="workspace-premium"
          />
        </View>
      </View>
      <Text style={text('body', 'normal', small, theme.colors.onSurfaceVariant, 18)}>
        {t('teacher.learner.password')}
      </Text>
    </>
  );
}

function LearnerPage({ studentid }: { studentid: string }) {
  const answer = useTeacherLearner(studentid);
  const title = useLearnerTitle(studentid, answer.data?.learner);
  const { back } = useTeacherBack('/teacher/learners');
  return (
    <TeacherPage
      testID="teacher-learner"
      title={title}
      hasHeader
      answer={answer}
      skeleton={<LearnerSkeleton />}
      onBack={back}>
      {data => <LearnerContent data={data} now={answer.now} />}
    </TeacherPage>
  );
}

export default function LearnerScreen() {
  const { studentid = '' } = useLocalSearchParams<{ studentid?: string }>();
  // The navigator keeps one instance of this page and changes its parameters:
  // the key starts everything new for another learner.
  return <LearnerPage key={studentid} studentid={studentid} />;
}
