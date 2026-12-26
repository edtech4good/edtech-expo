import { MaterialIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { HIDE_FROM_SCREEN_READERS } from '@/components/ui/a11yHidden';
import usePageText from '@/components/ui/usePageText';

import { groupModules } from '../logic/modules';
import { scriptLanguage } from '../logic/people';
import ChoiceDialog from '../parts/ChoiceDialog';
import type { ModuleOption } from '../parts/ModuleChoice';
import { useDialog } from '../parts/useDialog';
import useContentName from '../scores/useContentName';

/**
 * The module of the table as its heading; with more than one module, a button
 * with a small arrow that opens the list of them.
 */
export default function ModuleHeading({
  modules,
  current,
  onChoose,
}: {
  modules: readonly ModuleOption[];
  current: ModuleOption;
  onChoose: (levelid: string) => void;
}) {
  const { t } = useTranslation();
  const dialog = useDialog();
  const contentName = useContentName();
  const chosen = contentName(current, 'levelname');
  const { text, theme } = usePageText(chosen.language);
  const several = modules.length > 1;
  const { groups, headings } = groupModules(modules);
  const style = text('display', 'bold', 18, theme.colors.onBackground, 23);

  if (!several) {
    return (
      <Text testID="glance-module" accessibilityRole="header" style={[style, { flexShrink: 1 }]}>
        {chosen.text}
      </Text>
    );
  }
  return (
    <View accessibilityRole="header" style={{ flexShrink: 1 }}>
      <Pressable
        ref={dialog.field}
        testID="glance-module"
        accessibilityRole="button"
        accessibilityLabel={`${t('teacher.pick.module')}, ${chosen.text}`}
        accessibilityState={{ expanded: dialog.open }}
        aria-expanded={dialog.open}
        onPress={dialog.show}
        style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Text style={[style, { flexShrink: 1 }]}>{chosen.text}</Text>
        <MaterialIcons
          {...HIDE_FROM_SCREEN_READERS}
          name="keyboard-arrow-down"
          size={24}
          color={theme.colors.onBackground}
        />
      </Pressable>
      <ChoiceDialog
        testID="glance-module-dialog"
        visible={dialog.open}
        title={t('teacher.pick.chooseModule')}
        chosenId={current.levelid}
        options={groups.flatMap(group => {
          const detail = headings
            ? `${contentName(group.curriculum, 'curriculumname').text} · ${
                contentName(group.grade, 'gradename').text
              }`
            : undefined;
          return group.modules.map(module => {
            const name = contentName(module, 'levelname');
            return {
              id: module.levelid,
              label: name.text,
              labelLanguage: name.language,
              detail,
              detailLanguage: detail ? scriptLanguage(detail) : undefined,
            };
          });
        })}
        onChoose={onChoose}
        onClose={dialog.close}
      />
    </View>
  );
}
