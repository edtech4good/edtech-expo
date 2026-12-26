import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { cardLabel } from '@/components/cardLabel';
import ProgressBar from '@/components/ui/ProgressBar';
import useBarHeight from '@/components/ui/useBarHeight';
import usePageText from '@/components/ui/usePageText';
import type { TeacherOverviewLearner } from '@/models';
import { useAppSelector } from '@/redux';
import { getSelectedLanguage } from '@/redux/slices';

import { scriptLanguage, shownName } from '../logic/people';
import { lessonShare, lessonsText } from '../logic/results';
import { lastActiveSentence, lastActiveWord, reasonText } from '../logic/words';
import { LearnerAvatar, ListRow, useSmallSize } from '../parts';

export interface LearnerRowProps {
  learner: TeacherOverviewLearner;
  /** Whether the row says why the learner needs a look. */
  showReason: boolean;
  /** One line per learner. */
  wide: boolean;
  now: Date;
  onOpen: (studentid: string) => void;
}

/** A learner in the list: who, when last active, and how far. */
function LearnerRow({ learner, showReason, wide, now, onOpen }: LearnerRowProps) {
  const { t } = useTranslation();
  const language = useAppSelector(getSelectedLanguage);
  const { name, username } = shownName(learner);
  const { text: nameText } = usePageText(scriptLanguage(name));
  const { text, theme } = usePageText();
  const small = useSmallSize();
  const barHeight = useBarHeight();
  const { lessonsCompleted: done, lessonsTotal: total } = learner;

  const when = lastActiveWord(learner.lastactive, now, t, language);
  const lessons = total > 0 ? lessonsText(done, total, t) : t('teacher.noLessons');
  const reason =
    showReason && learner.reasons.length > 0
      ? reasonText(learner.reasons[0], learner.lastactive, now, t)
      : null;
  const muted = text('body', 'normal', small, theme.colors.onSurfaceVariant, 18);

  // A long name or username breaks instead of leaving the row.
  const nameWords = (
    <Text
      style={[
        nameText('body', 'semi', 15, theme.colors.onBackground, 21),
        { flexShrink: 1, maxWidth: '100%' },
      ]}>
      {name}
    </Text>
  );
  const usernameWords = username && (
    <Text style={[muted, { flexShrink: 1, maxWidth: '100%' }]}>{username}</Text>
  );
  const bar = <ProgressBar progress={lessonShare(done, total).progress} height={barHeight(6)} />;
  const reasonWords = reason && <Text style={muted}>{reason}</Text>;

  return (
    <ListRow
      testID={`teacher-learner-${learner.studentid}`}
      spoken={cardLabel(
        name,
        username,
        lastActiveSentence(learner.lastactive, now, t, language),
        lessons,
        reason,
      )}
      leading={<LearnerAvatar learner={learner} />}
      onPress={() => onOpen(learner.studentid)}
      arrow={false}>
      {wide ? (
        // Columns of set shares, so that they line up from row to row.
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <View style={{ flex: 3, minWidth: 0, alignItems: 'flex-start' }}>
            {nameWords}
            {usernameWords}
          </View>
          <View style={{ flex: 3, minWidth: 0 }}>{bar}</View>
          <View style={{ flex: 2, minWidth: 0 }}>
            <Text style={muted}>{lessons}</Text>
          </View>
          <View style={{ flex: 2, minWidth: 0 }}>
            <Text style={muted}>{when}</Text>
          </View>
          {showReason && <View style={{ flex: 4, minWidth: 0 }}>{reasonWords}</View>}
        </View>
      ) : (
        <>
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 6 }}>
            {nameWords}
            {usernameWords}
            <Text style={[muted, { marginLeft: 'auto' }]}>{when}</Text>
          </View>
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'center',
              columnGap: 12,
              marginTop: 5,
            }}>
            <View style={{ flexGrow: 1, flexBasis: 80 }}>{bar}</View>
            <Text style={muted}>{lessons}</Text>
          </View>
          {reasonWords}
        </>
      )}
    </ListRow>
  );
}

export default memo(LearnerRow);
