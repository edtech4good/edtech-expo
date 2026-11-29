import ScrimModal from '@/components/ui/ScrimModal';

import ResumeVideoPopUp from './ResumeVideoPopUp';

interface Props {
  visible: boolean;
  header: string;
  onResume: () => void;
  onClose: () => void;
}

/**
 * The "resume where you stopped?" prompt in its dialog. Android's Back is the
 * prompt's "No": it closes the prompt and does not resume.
 */
export default function ResumeVideoModal({
  visible,
  header,
  onResume,
  onClose,
}: Props) {
  return (
    <ScrimModal visible={visible} onRequestClose={onClose}>
      <ResumeVideoPopUp header={header} onClose={onClose} onResume={onResume} />
    </ScrimModal>
  );
}
