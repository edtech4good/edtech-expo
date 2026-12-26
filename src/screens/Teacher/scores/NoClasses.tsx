import { useTranslation } from 'react-i18next';

import { useDesign } from '@/services';

import Words from './Words';

/** A school with no classes. */
export default function NoClasses() {
  const { t } = useTranslation();
  const { isCorporate } = useDesign();
  return (
    <Words size={15} line={21}>
      {t(isCorporate ? 'teacher.noCohorts' : 'teacher.noClasses')}
    </Words>
  );
}
