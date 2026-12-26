import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { cardLabel } from '@/components/cardLabel';
import usePageText from '@/components/ui/usePageText';
import type { TeacherOverviewAnswer } from '@/models';

import { ListCard, ListRow, PageHeading } from '../parts';

/** What the class did lately. Certificates have a row only when there are any. */
export default function LastDays({
  recent,
  besideLink = false,
}: {
  recent: TeacherOverviewAnswer['recent'];
  /** The heading next door holds a link, which is taller than the words. */
  besideLink?: boolean;
}) {
  const { t } = useTranslation();
  const { text, theme } = usePageText();
  const rows: Array<[string, number]> = [
    ['lessons', recent.lessonsCompleted],
    ['quizzes', recent.quizzesPassed],
    ['awards', recent.awards],
  ];
  if (recent.certificates > 0) rows.push(['certificates', recent.certificates]);
  return (
    <View testID="teacher-recent" style={{ gap: 8 }}>
      <View style={besideLink ? { minHeight: 48, justifyContent: 'center' } : undefined}>
        <PageHeading title={t('teacher.recent.title', { days: recent.days })} />
      </View>
      <ListCard>
        {rows.map(([key, value]) => {
          const label = t(`teacher.recent.${key}`);
          return (
            <ListRow
              key={key}
              testID={`teacher-recent-${key}`}
              spoken={cardLabel(label, String(value))}
              trailing={
                <Text style={text('body', 'bold', 15, theme.colors.onBackground, 21)}>{value}</Text>
              }>
              <Text style={text('body', 'normal', 15, theme.colors.onBackground, 21)}>{label}</Text>
            </ListRow>
          );
        })}
      </ListCard>
    </View>
  );
}
