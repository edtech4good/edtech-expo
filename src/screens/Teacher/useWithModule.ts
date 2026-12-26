import { useCallback, useEffect } from 'react';

import type { TeacherAnswer } from '@/services';

import { keptNote } from './logic/kept';

/**
 * A page made of the class's overview and one module's answer. `page` says
 * which of the two the page stands or falls with. Refreshing asks for both, a
 * kept one of either is noted on the page, and a module that is gone is taken
 * off the list of modules by asking for the overview again.
 */
export default function useWithModule<T extends { asof: string }>(
  page: TeacherAnswer<T>,
  overview: TeacherAnswer<{ asof: string }>,
  module: TeacherAnswer<{ asof: string }>,
): TeacherAnswer<T> {
  const { refresh: refreshOverview } = overview;
  const { refresh: refreshModule, gone } = module;
  useEffect(() => {
    if (gone) refreshOverview();
  }, [gone, refreshOverview]);
  const refresh = useCallback(async () => {
    await Promise.all([refreshOverview(), refreshModule()]);
  }, [refreshOverview, refreshModule]);
  const other: TeacherAnswer<{ asof: string }> =
    (page as TeacherAnswer<{ asof: string }>) === module ? overview : module;
  return { ...page, ...keptNote(page, other), refresh };
}
