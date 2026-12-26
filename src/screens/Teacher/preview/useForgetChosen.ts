import { useEffect } from 'react';

import { useAppDispatch } from '@/redux';
import { ResultActions, SelectionActions } from '@/redux/slices';

/**
 * Leaving the preview leaves nothing chosen behind. To be called above the
 * preview's boundary: a page that throws as it is first drawn takes the stack
 * with it before any of its effects has run.
 */
export function useForgetChosen() {
  const dispatch = useAppDispatch();
  useEffect(
    () => () => {
      dispatch(SelectionActions.selectLesson(undefined));
      dispatch(SelectionActions.selectModule(undefined));
      dispatch(SelectionActions.clearModuleResource());
      dispatch(ResultActions.clearResult());
    },
    [dispatch],
  );
}
