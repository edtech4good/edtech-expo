import { Text, View } from 'react-native';

import { HIDE_FROM_SCREEN_READERS } from '@/components/ui/a11yHidden';
import usePageText from '@/components/ui/usePageText';
import type { TeacherPerson } from '@/models';
import { useDesign } from '@/services';

import { avatarTint, initials, scriptLanguage } from '../logic/people';

/**
 * A learner's initials on their tint: round in corporate, 8 corners in kids.
 * Decoration only; the name beside it is what is read.
 */
export default function LearnerAvatar({
  learner,
  testID,
}: {
  learner: TeacherPerson;
  testID?: string;
}) {
  const letters = initials(learner);
  const { text, theme } = usePageText(scriptLanguage(letters));
  const { isCorporate } = useDesign();
  return (
    <View
      testID={testID}
      {...HIDE_FROM_SCREEN_READERS}
      style={{
        // Grows with enlarged text rather than cutting it.
        minWidth: 42,
        minHeight: 42,
        paddingHorizontal: 2,
        borderRadius: isCorporate ? theme.radii.pill : theme.radii.card,
        backgroundColor: avatarTint(learner.studentid),
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text style={text('body', 'bold', 14, theme.colors.onBackground, 20)}>
        {letters}
      </Text>
    </View>
  );
}
