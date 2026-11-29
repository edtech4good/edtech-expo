import ScrimModal from '@/components/ui/ScrimModal';
import { ComponentProps } from 'react';

import ResultPopUp from './ResultPopUp';

type Props = ComponentProps<typeof ResultPopUp> & {
  isVisible: boolean;
};

/**
 * The Practice and Quiz result popup in its dialog. The popup's one button
 * (Continue, Try again or Show answer) and Android's Back button run the same
 * `onPress`: the answer is already given, so Back must not leave the learner
 * stuck behind a dialog, and it does nothing the button would not.
 */
export default function ResultPopUpModal({ isVisible, ...popup }: Props) {
  return (
    <ScrimModal
      visible={isVisible}
      onRequestClose={popup.onPress ?? (() => undefined)}>
      <ResultPopUp {...popup} />
    </ScrimModal>
  );
}
