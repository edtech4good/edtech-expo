import { MaterialIcons } from '@expo/vector-icons';
import { Text, View } from 'react-native';

import { cardLabel } from '@/components/cardLabel';
import { HIDE_FROM_SCREEN_READERS } from '@/components/ui/a11yHidden';
import usePageText from '@/components/ui/usePageText';

import { ListCard, ListRow, PageHeading, useSmallSize } from '../parts';
import type { EarnedRow } from './rows';

type Icon = keyof typeof MaterialIcons.glyphMap;

function Row({ row, icon }: { row: EarnedRow; icon: Icon }) {
  const { text: nameText, theme } = usePageText(row.name.language);
  const { text } = usePageText();
  const small = useSmallSize();
  return (
    <ListRow
      testID="teacher-earned-row"
      spoken={cardLabel(row.name.text, row.detail)}
      leading={
        <MaterialIcons
          {...HIDE_FROM_SCREEN_READERS}
          name={icon}
          size={24}
          color={theme.colors.primary}
        />
      }>
      <Text style={nameText('body', 'semi', 15, theme.colors.onBackground, 21)}>{row.name.text}</Text>
      <Text style={text('body', 'normal', small, theme.colors.onSurfaceVariant, 18)}>{row.detail}</Text>
    </ListRow>
  );
}

/** Awards or certificates, with their heading; nothing when there are none. */
export default function EarnedList({
  title,
  rows,
  icon,
  testID,
}: {
  title: string;
  rows: EarnedRow[];
  icon: Icon;
  testID: string;
}) {
  if (rows.length === 0) return null;
  return (
    <View testID={testID} style={{ gap: 10 }}>
      <PageHeading title={title} />
      <ListCard>
        {rows.map(row => (
          <Row key={row.key} row={row} icon={icon} />
        ))}
      </ListCard>
    </View>
  );
}
