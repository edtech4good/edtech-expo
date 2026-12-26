import { useCallback, useEffect } from 'react';

import type { TeacherAnswer } from '@/services';

import { keptNote } from './logic/kept';

/**
 * A page made of the class's overview and one module's answer. `page` says
 * which of the two the page stands or falls with. Refreshing asks for both, and
 * a module that is gone is taken off the list of modules by asking for the
 * overview again. The saved note goes by what the page draws from: its own
 * answer, and the module's where that is a second one (My class's table). Of
 * the overview a page that stands on the module has only the list of modules,
 * so a kept overview is not noted over its fresh numbers (Scores).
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
  return { ...page, ...keptNote(page, module), refresh };
}
