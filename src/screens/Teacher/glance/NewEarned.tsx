import { MaterialIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { cardLabel } from '@/components/cardLabel';
import { HIDE_FROM_SCREEN_READERS } from '@/components/ui/a11yHidden';
import usePageText from '@/components/ui/usePageText';
import type { TeacherOverviewAnswer } from '@/models';
import { useAppSelector } from '@/redux';
import { getSelectedLanguage } from '@/redux/slices';

import { awardRows, certificateRows } from '../learner/rows';
import { listNames, scriptLanguage, type ListName } from '../logic/people';
import ListCard, { ListRow } from '../parts/ListCard';
import PageHeading from '../parts/PageHeading';
import PersonName from '../parts/PersonName';
import { useSmallSize } from '../parts/sizes';
import { newest } from './gridLogic';

interface Earned extends ListName {
  key: string;
  studentid: string;
  what: { text: string; language?: string };
}

function Row({
  row,
  icon,
  onOpen,
}: {
  row: Earned;
  icon: keyof typeof MaterialIcons.glyphMap;
  onOpen: (studentid: string) => void;
}) {
  const { text: nameText, theme } = usePageText(scriptLanguage(row.name));
  const { text } = usePageText(scriptLanguage(row.what.text) ?? row.what.language);
  const small = useSmallSize();
  return (
    <ListRow
      testID={`glance-earned-${row.key}`}
      spoken={cardLabel(row.name, row.username, row.what.text)}
      onPress={() => onOpen(row.studentid)}
      arrow={false}
      leading={
        <MaterialIcons
          {...HIDE_FROM_SCREEN_READERS}
          name={icon}
          size={24}
          color={theme.colors.primary}
        />
      }>
      <PersonName
        name={row.name}
        username={row.username}
        style={nameText('body', 'semi', 15, theme.colors.onBackground, 21)}
      />
      <Text style={text('body', 'normal', small, theme.colors.onSurfaceVariant, 18)}>
        {row.what.text}
      </Text>
    </ListRow>
  );
}

/**
 * The class's newest awards and certificates, each list only when it has any.
 * A row opens its learner; one of somebody no longer in the class is left out.
 */
export default function NewEarned({
  overview,
  onOpen,
  besideLink = false,
}: {
  overview: TeacherOverviewAnswer;
  onOpen: (studentid: string) => void;
  /** The heading next door holds a link, which is taller than the words. */
  besideLink?: boolean;
}) {
  const { t } = useTranslation();
  const language = useAppSelector(getSelectedLanguage);
  const lists = newEarned(overview, t, language);

  return (
    <>
      {lists.map((list, index) => (
        <View key={list.id} testID={`glance-${list.id}`} style={{ gap: 8 }}>
          <View
            style={
              besideLink && index === 0 ? { minHeight: 48, justifyContent: 'center' } : undefined
            }>
            <PageHeading title={t(list.title)} />
          </View>
          <ListCard>
            {list.rows.map(row => (
              <Row key={row.key} row={row} icon={list.icon} onOpen={onOpen} />
            ))}
          </ListCard>
        </View>
      ))}
    </>
  );
}

/** The lists there are to show: awards, then certificates. */
export function newEarned(
  overview: TeacherOverviewAnswer,
  t: (key: string, options?: Record<string, unknown>) => string,
  language: string,
) {
  const names = listNames(overview.learners);
  const awards = overview.newawards.filter(a => names.has(a.studentid));
  const certificates = overview.newcertificates.filter(c => names.has(c.studentid));
  return [
    {
      id: 'new-awards',
      title: 'teacher.newAwards',
      icon: 'emoji-events' as const,
      rows: newest(awards, a => a.earnedat).map(award => ({
        key: `${award.studentid}-${award.level.levelid}`,
        studentid: award.studentid,
        ...(names.get(award.studentid) as ListName),
        what: awardRows([{ ...award, approximate: false }], t, language)[0].name,
      })),
    },
    {
      id: 'new-certificates',
      title: 'teacher.newCertificates',
      icon: 'workspace-premium' as const,
      rows: newest(certificates, c => c.issuedat).map(certificate => ({
        key: `${certificate.studentid}-${certificate.scope}-${certificate.scopeid}`,
        studentid: certificate.studentid,
        ...(names.get(certificate.studentid) as ListName),
        what: certificateRows([certificate], t, language)[0].name,
      })),
    },
  ].filter(list => list.rows.length > 0);
}
