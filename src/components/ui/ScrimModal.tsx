import { Modal } from 'react-native';

import BlackVeil from '../BlackVeil';
import Expanded from '../layouts/Expanded';

export interface ScrimModalProps {
  visible: boolean;
  /**
   * What Android's Back button (and TalkBack's back gesture) does while this
   * dialog is open. Required on purpose: a `Modal` without it ignores Back, so
   * a screen-reader or keyboard user cannot leave the dialog. Pass the
   * dialog's NON-destructive dismiss: its cancel action, the only action of an
   * inform dialog, or a result popup's continue. Never a submit, delete or log
   * out.
   */
  onRequestClose: () => void;
  /** Once the dialog is on screen: the place to move focus into it. */
  onShow?: () => void;
  children: React.ReactNode;
}

/**
 * A fade-in dialog over a 80% black veil, its content centred. The one shape
 * GenericModal, the resume prompt and the practice/quiz result popups share.
 */
export default function ScrimModal({
  visible,
  onRequestClose,
  onShow,
  children,
}: ScrimModalProps) {
  return (
    <Modal
      animationType="fade"
      transparent={true}
      presentationStyle="overFullScreen"
      visible={visible}
      onRequestClose={onRequestClose}
      onShow={onShow}>
      <BlackVeil opacity={0.8} />
      <Expanded justifyContent="center">{children}</Expanded>
    </Modal>
  );
}
