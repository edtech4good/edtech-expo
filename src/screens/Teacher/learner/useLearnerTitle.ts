import { useNavigation } from 'expo-router';
import { useLayoutEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useTheme } from 'styled-components/native';

import { useHeaderTitleSize } from '@/components/ui/barText';
import { hasKhmer } from '@/components/ui/khmerRoom';
import type { TeacherClassesAnswer, TeacherOverviewAnswer } from '@/models';
import { useAppSelector } from '@/redux';
import { getProfile, getTeacherChoice, getTeacherEntry, teacherKeys } from '@/redux/slices';
import { useFont } from '@/services';

import { scriptLanguage } from '../logic/people';
import { headerName } from './rows';

/** The learner as the kept overview of the current class knows them. */
function useKeptPerson(studentid: string) {
  const ownerId = useAppSelector(getProfile)?.schooluserid;
  const { classId } = useAppSelector(getTeacherChoice);
  const list = useAppSelector(getTeacherEntry(ownerId, teacherKeys.classes))?.data as
    | TeacherClassesAnswer
    | undefined;
  const current = list?.classes.find(c => c.standardid === classId) ?? list?.classes[0];
  const overview = useAppSelector(
    getTeacherEntry(ownerId, current ? teacherKeys.overview(current.standardid) : null),
  )?.data as TeacherOverviewAnswer | undefined;
  return overview?.learners.find(l => l.studentid === studentid);
}

/**
 * Sets the header's title to the learner's name, in the font of its own script:
 * from the answer, else from the class that was kept, else "Learners". Returns
 * the title.
 *
 * The header is outside the page's boundary (TeacherPageBoundary), so it is
 * only ever given a text: a name that is not one, or is empty, is no title.
 */
export default function useLearnerTitle(
  studentid: string,
  person: { firstname: string; username: string } | undefined,
): string {
  const { t } = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation();
  const kept = useKeptPerson(studentid);
  const known = person ?? kept;
  const name: unknown = known && headerName(known);
  const title = typeof name === 'string' && name ? name : t('teacher.nav.learners');
  const fontFamily = useFont('semi', 'body', scriptLanguage(title));
  const color = theme.colors.customHeaderTitle;
  // As the shell's own titles: larger with the system's text, and in Khmer with
  // room below for the lowest signs.
  const size = useHeaderTitleSize(hasKhmer(title));

  // Before the page is painted: another learner's name must never show.
  useLayoutEffect(() => {
    const headerTitleStyle = { fontFamily, color, ...size };
    navigation.setOptions({ title, headerTitleStyle });
  }, [navigation, title, fontFamily, color, size]);

  return title;
}
