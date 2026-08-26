import { useState } from 'react'
import { Button } from './Button'
import { Modal, ModalFooter } from './Modal'

interface ConfirmDialogProps {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  onConfirm: () => Promise<void> | void
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Excluir',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const [working, setWorking] = useState(false)

  async function handleConfirm() {
    setWorking(true)
    try {
      await onConfirm()
    } finally {
      setWorking(false)
    }
  }

  return (
    <Modal open={open} onClose={onCancel} title={title} size="sm">
      <p className="text-sm text-ink-2">{message}</p>
      <ModalFooter>
        <Button variant="secondary" onClick={onCancel} disabled={working}>
          Cancelar
        </Button>
        <Button variant="danger" onClick={handleConfirm} loading={working}>
          {confirmLabel}
        </Button>
      </ModalFooter>
    </Modal>
  )
}
