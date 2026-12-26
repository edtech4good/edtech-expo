import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { cardLabel } from '@/components/cardLabel';
import usePageText from '@/components/ui/usePageText';
import type { TeacherOverviewLearner } from '@/models';

import { scriptLanguage, shownName } from '../logic/people';
import { reasonText } from '../logic/words';
import { LearnerAvatar, ListCard, ListRow, PageHeading, useSmallSize } from '../parts';

function LookRow({
  learner,
  now,
  onOpen,
}: {
  learner: TeacherOverviewLearner;
  now: Date;
  onOpen: (studentid: string) => void;
}) {
  const { t } = useTranslation();
  const { name } = shownName(learner);
  const { text: nameText } = usePageText(scriptLanguage(name));
  const { text, theme } = usePageText();
  const small = useSmallSize();
  const reason = reasonText(learner.reasons[0], learner.lastactive, now, t);
  return (
    <ListRow
      testID={`teacher-look-${learner.studentid}`}
      spoken={cardLabel(name, reason)}
      leading={<LearnerAvatar learner={learner} />}
      onPress={() => onOpen(learner.studentid)}>
      <Text style={nameText('body', 'semi', 15, theme.colors.onBackground, 21)}>{name}</Text>
      <Text style={text('body', 'normal', small, theme.colors.onSurfaceVariant, 18)}>{reason}</Text>
    </ListRow>
  );
}

/**
 * The learners to check on. `learners` are all of them, in the order to show
 * (logic/order needsLook); the first `length` get a row. With `link`, "See all"
 * stands beside the heading.
 */
export default function NeedsALook({
  learners,
  length,
  link,
  now,
  onOpen,
  onSeeAll,
}: {
  learners: readonly TeacherOverviewLearner[];
  length: number;
  link: boolean;
  now: Date;
  onOpen: (studentid: string) => void;
  onSeeAll: () => void;
}) {
  const { t } = useTranslation();
  const { text, theme } = usePageText();
  return (
    <View testID="teacher-look" style={{ gap: 8 }}>
      <PageHeading
        title={t('teacher.look.title')}
        link={
          link
            ? { label: t('teacher.look.seeAll', { count: learners.length }), onPress: onSeeAll }
            : undefined
        }
      />
      <ListCard>
        {learners.length === 0 ? (
          <ListRow spoken={t('teacher.look.none')}>
            <Text style={text('body', 'normal', 15, theme.colors.onBackground, 21)}>
              {t('teacher.look.none')}
            </Text>
          </ListRow>
        ) : (
          learners
            .slice(0, length)
            .map(learner => (
              <LookRow key={learner.studentid} learner={learner} now={now} onOpen={onOpen} />
            ))
        )}
      </ListCard>
    </View>
  );
}
