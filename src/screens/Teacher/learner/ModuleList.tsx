import { MaterialIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import CardPicture from '@/components/CardPicture';
import { cardLabel } from '@/components/cardLabel';
import { HIDE_FROM_SCREEN_READERS } from '@/components/ui/a11yHidden';
import usePageText from '@/components/ui/usePageText';
import { ModulePictures } from '@/constants';
import { useDesign } from '@/services';
import { getRemoteResourceUrl } from '@/utils';

import { ListCard, ListRow, PageHeading, useSmallSize, useTextSize } from '../parts';
import type { ModuleRow, ModuleRowGroup } from './rows';

const TILE = 46;

/** Kids: the bag the learner sees for this module; corporate: its number. */
function ModuleMark({ row }: { row: ModuleRow }) {
  const { isCorporate } = useDesign();
  const { text, theme } = usePageText();
  if (!isCorporate) {
    return (
      <View testID="teacher-module-picture" {...HIDE_FROM_SCREEN_READERS}>
        <CardPicture
          // The learner's module list picks by place in the grade, going round.
          picture={ModulePictures[(row.place - 1) % ModulePictures.length]}
          uploaded={getRemoteResourceUrl(`level-${row.levelid}.jpg`)}
          width={TILE}
          height={TILE}
        />
      </View>
    );
  }
  return (
    <View
      testID="teacher-module-number"
      {...HIDE_FROM_SCREEN_READERS}
      style={{
        minWidth: TILE,
        minHeight: TILE,
        borderRadius: 12,
        backgroundColor: theme.colors.primaryLight,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text style={text('display', 'bold', 18, theme.colors.primaryDark, 23)}>{row.place}</Text>
    </View>
  );
}

function Row({ row }: { row: ModuleRow }) {
  const { t } = useTranslation();
  const { text: nameText, theme } = usePageText(row.name.language);
  const { text } = usePageText();
  const small = useSmallSize();
  const tag = useTextSize(13);
  const done = t('screen.lesson.status.done');
  return (
    <ListRow
      testID="teacher-module-row"
      spoken={cardLabel(row.name.text, row.meta, row.done ? done : '')}
      leading={<ModuleMark row={row} />}
      trailing={
        row.done ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <MaterialIcons
              {...HIDE_FROM_SCREEN_READERS}
              name="check"
              size={18}
              color={theme.colors.successText}
            />
            <Text style={[text('body', 'semi', tag, theme.colors.successText, 18), { flexShrink: 1 }]}>
              {done}
            </Text>
          </View>
        ) : undefined
      }>
      <Text style={nameText('body', 'semi', 15, theme.colors.onBackground, 21)}>{row.name.text}</Text>
      <Text style={text('body', 'normal', small, theme.colors.onSurfaceVariant, 18)}>{row.meta}</Text>
    </ListRow>
  );
}

function GroupHeading({ text: value, language }: { text: string; language?: string }) {
  const { text, theme } = usePageText(language);
  const size = useTextSize(13);
  return (
    <Text
      accessibilityRole="header"
      style={text('body', 'semi', size, theme.colors.onSurfaceVariant, 18)}>
      {value}
    </Text>
  );
}

export default function ModuleList({ groups }: { groups: ModuleRowGroup[] }) {
  const { t } = useTranslation();
  const { text, theme } = usePageText();
  return (
    <View testID="teacher-learner-modules" style={{ gap: 10 }}>
      <PageHeading title={t('teacher.learner.modules')} />
      {groups.length === 0 && (
        <Text style={text('body', 'normal', 14, theme.colors.onSurfaceVariant, 20)}>
          {t('teacher.learner.noModules')}
        </Text>
      )}
      {groups.map(group => (
        <View key={group.key} style={{ gap: 6 }}>
          {group.heading && <GroupHeading {...group.heading} />}
          <ListCard>
            {group.rows.map(row => (
              <Row key={row.levelid} row={row} />
            ))}
          </ListCard>
        </View>
      ))}
    </View>
  );
}
