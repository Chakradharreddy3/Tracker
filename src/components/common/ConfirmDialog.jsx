import { Button } from './Button.jsx';
import { Modal } from './Modal.jsx';

export function ConfirmDialog({
  isOpen,
  title,
  message,
  details,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirmVariant = 'danger',
  isBusy = false,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal
      isOpen={isOpen}
      title={title}
      onClose={isBusy ? () => {} : onCancel}
      closeOnBackdrop={!isBusy}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={isBusy}>
            {cancelLabel}
          </Button>
          <Button variant={confirmVariant} onClick={onConfirm} disabled={isBusy}>
            {isBusy ? 'Processing…' : confirmLabel}
          </Button>
        </>
      }
    >
      <p>{message}</p>
      {details && (
        <p className="field-hint" style={{ marginTop: 8 }}>
          {details}
        </p>
      )}
    </Modal>
  );
}
