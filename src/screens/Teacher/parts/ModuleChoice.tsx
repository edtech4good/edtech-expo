import { MaterialIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { HIDE_FROM_SCREEN_READERS } from '@/components/ui/a11yHidden';
import usePageText from '@/components/ui/usePageText';
import { textOf, type ContentText, type TranslatableRow } from '@/i18n/contentText';
import type { TeacherCurriculumName, TeacherGradeName, TeacherLevelName } from '@/models';
import { useAppSelector } from '@/redux';
import { getSelectedLanguage } from '@/redux/slices';

import { groupModules } from '../logic/modules';
import { scriptLanguage } from '../logic/people';
import ChoiceDialog from './ChoiceDialog';
import ChoiceField from './ChoiceField';
import { useDialog } from './useDialog';

export type ModuleOption = TeacherLevelName & {
  grade: TeacherGradeName;
  curriculum: TeacherCurriculumName;
};

/** The chosen module as the heading of what it shows, with a small arrow. */
function Heading({
  value,
  valueLanguage,
  spoken,
  open,
  onPress,
  testID,
  fieldRef,
}: {
  value: string;
  valueLanguage?: string;
  spoken: string;
  open: boolean;
  onPress?: () => void;
  testID: string;
  fieldRef: ReturnType<typeof useDialog>['field'];
}) {
  const { text, theme } = usePageText(valueLanguage);
  const style = text('display', 'bold', 18, theme.colors.onBackground, 23);
  if (!onPress) {
    return (
      <Text testID={testID} accessibilityRole="header" style={[style, { flexShrink: 1 }]}>
        {value}
      </Text>
    );
  }
  return (
    <View accessibilityRole="header" style={{ flexShrink: 1 }}>
      <Pressable
        ref={fieldRef}
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={spoken}
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        onPress={onPress}
        style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Text style={[style, { flexShrink: 1 }]}>{value}</Text>
        <MaterialIcons
          {...HIDE_FROM_SCREEN_READERS}
          name="keyboard-arrow-down"
          size={24}
          color={theme.colors.onBackground}
        />
      </Pressable>
    </View>
  );
}

/**
 * The module a page shows, and choosing another: a labelled field, or as
 * `heading` the module's name over what belongs to it. Names follow the interface's
 * language where translated. With modules of more than one curriculum or
 * grade, each row says which. With one module it is plain text. Give it the
 * overview's modules and useTeacherModuleChoice()'s current and choose.
 */
export default function ModuleChoice({
  modules,
  current,
  onChoose,
  testID = 'module-choice',
  variant = 'field',
}: {
  modules?: readonly ModuleOption[];
  current?: ModuleOption;
  onChoose: (levelid: string) => void;
  testID?: string;
  variant?: 'field' | 'heading';
}) {
  const { t } = useTranslation();
  const language = useAppSelector(getSelectedLanguage);
  const dialog = useDialog();
  if (!current) return null;
  const several = (modules?.length ?? 0) > 1;
  const name = (row: object, field: string): ContentText =>
    textOf(row as TranslatableRow, field, undefined, language);
  const chosen = name(current, 'levelname');
  const label = t('teacher.pick.module');
  const { groups, headings } = groupModules(modules ?? []);

  return (
    <>
      {variant === 'heading' ? (
        <Heading
          fieldRef={dialog.field}
          testID={testID}
          value={chosen.text}
          valueLanguage={scriptLanguage(chosen.text) ?? chosen.language}
          spoken={`${label}, ${chosen.text}`}
          open={dialog.open}
          onPress={several ? dialog.show : undefined}
        />
      ) : (
        <ChoiceField
          ref={dialog.field}
          testID={testID}
          variant="field"
          label={label}
          value={chosen.text}
          valueLanguage={scriptLanguage(chosen.text) ?? chosen.language}
          spoken={`${label}, ${chosen.text}`}
          open={dialog.open}
          onPress={several ? dialog.show : undefined}
        />
      )}
      {several && (
        <ChoiceDialog
          testID={`${testID}-dialog`}
          visible={dialog.open}
          title={t('teacher.pick.chooseModule')}
          chosenId={current.levelid}
          options={groups.flatMap(group => {
            const curriculum = name(group.curriculum, 'curriculumname').text;
            const grade = name(group.grade, 'gradename').text;
            const detail = headings ? `${curriculum} · ${grade}` : undefined;
            return group.modules.map(module => {
              const { text, language: textLanguage } = name(module, 'levelname');
              return {
                id: module.levelid,
                label: text,
                labelLanguage: scriptLanguage(text) ?? textLanguage,
                detail,
                detailLanguage: detail ? scriptLanguage(detail) : undefined,
              };
            });
          })}
          onChoose={onChoose}
          onClose={dialog.close}
        />
      )}
    </>
  );
}
