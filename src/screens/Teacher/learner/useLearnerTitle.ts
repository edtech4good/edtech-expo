import { useNavigation } from 'expo-router';
import { useLayoutEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useTheme } from 'styled-components/native';

import { hasKhmer, khmerRoom } from '@/components/ui/khmerRoom';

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
  const title = known ? headerName(known) : t('teacher.nav.learners');
  const fontFamily = useFont('semi', 'body', scriptLanguage(title));
  const fontSize = theme.fontSizes.h4;
  const color = theme.colors.customHeaderTitle;
  // A header title is one line: in Khmer it needs room below for the lowest signs.
  const khmer = hasKhmer(title);

  // Before the page is painted: another learner's name must never show.
  useLayoutEffect(() => {
    const headerTitleStyle = { fontFamily, fontSize, color, ...(khmer ? khmerRoom(fontSize) : {}) };
    navigation.setOptions({ title, headerTitleStyle });
  }, [navigation, title, fontFamily, fontSize, color, khmer]);

  return title;
}
