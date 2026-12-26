import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { TeacherClass } from '@/models';
import { useDesign } from '@/services';

import { scriptLanguage } from '../logic/people';
import ChoiceDialog from './ChoiceDialog';
import ChoiceField from './ChoiceField';
import { useDialog } from './useDialog';

/**
 * The teacher's class (cohort, in corporate), and choosing another: a box on
 * My class (`field`), a name with a small arrow on a line elsewhere
 * (`compact`). With one class it is plain text. Nothing while there is no
 * current class. Give it useTeacherClass()'s classes, current and choose.
 */
export default function ClassChoice({
  classes,
  current,
  onChoose,
  variant,
  aside,
  testID = 'class-choice',
}: {
  classes?: readonly TeacherClass[];
  current?: TeacherClass;
  onChoose: (standardid: string) => void;
  variant: 'field' | 'compact';
  /** `compact`: what the page says on the right of the line. */
  aside?: ReactNode;
  testID?: string;
}) {
  const { t } = useTranslation();
  const { isCorporate } = useDesign();
  const dialog = useDialog();
  if (!current) return null;
  const several = (classes?.length ?? 0) > 1;
  const word = t(isCorporate ? 'teacher.pick.cohort' : 'teacher.pick.class');

  const field = (
    <ChoiceField
      ref={dialog.field}
      testID={testID}
      variant={variant}
      value={current.standardname}
      valueLanguage={scriptLanguage(current.standardname)}
      spoken={`${word}, ${current.standardname}`}
      open={dialog.open}
      onPress={several ? dialog.show : undefined}
    />
  );

  return (
    <>
      {variant === 'compact' ? (
        <View
          style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 }}>
          {field}
          {!!aside && <View style={{ flexGrow: 1, flexShrink: 1, alignItems: 'flex-end' }}>{aside}</View>}
        </View>
      ) : (
        field
      )}
      {several && (
        <ChoiceDialog
          testID={`${testID}-dialog`}
          visible={dialog.open}
          title={t(isCorporate ? 'teacher.pick.chooseCohort' : 'teacher.pick.chooseClass')}
          chosenId={current.standardid}
          options={(classes ?? []).map(c => ({
            id: c.standardid,
            label: c.standardname,
            labelLanguage: scriptLanguage(c.standardname),
            detail: t('teacher.countLearners', { count: c.learners }),
          }))}
          onChoose={onChoose}
          onClose={dialog.close}
        />
      )}
    </>
  );
}
