import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { cardLabel } from '@/components/cardLabel';
import usePageText from '@/components/ui/usePageText';
import type { TeacherOverviewLearner } from '@/models';

import { listNames, scriptLanguage, type ListName } from '../logic/people';
import { reasonText } from '../logic/words';
import {
  LearnerAvatar,
  ListCard,
  ListRow,
  PageHeading,
  PersonName,
  useSmallSize,
} from '../parts';

function LookRow({
  learner,
  called: { name, username },
  now,
  onOpen,
}: {
  learner: TeacherOverviewLearner;
  called: ListName;
  now: Date;
  onOpen: (studentid: string) => void;
}) {
  const { t } = useTranslation();
  const { text: nameText } = usePageText(scriptLanguage(name));
  const { text, theme } = usePageText();
  const small = useSmallSize();
  const reason = reasonText(learner.reasons[0], learner.lastactive, now, t);
  return (
    <ListRow
      testID={`teacher-look-${learner.studentid}`}
      spoken={cardLabel(name, username, reason)}
      leading={<LearnerAvatar learner={learner} />}
      onPress={() => onOpen(learner.studentid)}>
      <PersonName
        name={name}
        username={username}
        style={nameText('body', 'semi', 15, theme.colors.onBackground, 21)}
      />
      <Text style={text('body', 'normal', small, theme.colors.onSurfaceVariant, 18)}>{reason}</Text>
    </ListRow>
  );
}

/**
 * The learners to check on. `learners` are all of them, in the order to show
 * (logic/order needsLook); the first `length` get a row. With `link`, "See all"
 * stands beside the heading. `everybody` is the whole class, among whom a
 * shared first name is told apart.
 */
export default function NeedsALook({
  learners,
  everybody,
  length,
  link,
  now,
  onOpen,
  onSeeAll,
}: {
  learners: readonly TeacherOverviewLearner[];
  everybody: readonly TeacherOverviewLearner[];
  length: number;
  link: boolean;
  now: Date;
  onOpen: (studentid: string) => void;
  onSeeAll: () => void;
}) {
  const { t } = useTranslation();
  const { text, theme } = usePageText();
  const names = listNames(everybody);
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
              <LookRow
                key={learner.studentid}
                learner={learner}
                called={names.get(learner.studentid) as ListName}
                now={now}
                onOpen={onOpen}
              />
            ))
        )}
      </ListCard>
    </View>
  );
}
