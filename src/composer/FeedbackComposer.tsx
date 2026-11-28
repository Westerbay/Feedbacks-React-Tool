import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { FeedbackDraft, FeedbackWidgetProps } from '../contracts.js'
import { WidgetIcon } from '../WidgetIcon.js'

interface FeedbackComposerProps {
  widgetRoot?: HTMLElement
  selection: Omit<FeedbackDraft, 'message'>
  onSubmit: FeedbackWidgetProps['onSubmit']
  onCancel: () => void
  onSuccess: () => void
}

export function FeedbackComposer({
  widgetRoot,
  selection,
  onSubmit,
  onCancel,
  onSuccess,
}: FeedbackComposerProps) {
  const id = useId()
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const submittingRef = useRef(false)
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState<'editing' | 'sending' | 'error'>('editing')
  const cleanedMessage = message.trim()
  const sending = status === 'sending'
  const failed = status === 'error'

  useLayoutEffect(() => {
    inputRef.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    const boundary = widgetRoot ?? inputRef.current?.form
    if (!boundary) return

    function handleEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.isComposing || event.defaultPrevented) return
      event.preventDefault()
      event.stopPropagation()
      if (!submittingRef.current) onCancel()
    }

    boundary.addEventListener('keydown', handleEscape)
    return () => boundary.removeEventListener('keydown', handleEscape)
  }, [onCancel, widgetRoot])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    event.stopPropagation()
    if (!cleanedMessage || submittingRef.current) return

    submittingRef.current = true
    setStatus('sending')
    try {
      await onSubmit({ ...selection, message: cleanedMessage })
    } catch {
      if (inputRef.current) {
        submittingRef.current = false
        setStatus('error')
      }
      return
    }

    if (inputRef.current) onSuccess()
  }

  function handleCancel() {
    if (!submittingRef.current) onCancel()
  }

  function handleMessageKeyDown(event: ReactKeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey || event.defaultPrevented) return
    // Some browsers end IME composition before dispatching the confirming keydown.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return

    event.preventDefault()
    if (!event.repeat && cleanedMessage && !submittingRef.current) {
      event.currentTarget.form?.requestSubmit()
    }
  }

  return (
    <form
      aria-labelledby={`${id}-title`}
      className="rfw-composer"
      onSubmit={handleSubmit}
    >
      <label id={`${id}-title`} htmlFor={`${id}-message`} className="rfw-sr-only">
        Ajouter un commentaire
      </label>
      <textarea
        id={`${id}-message`}
        ref={inputRef}
        className="rfw-composer-input"
        value={message}
        readOnly={sending}
        aria-describedby={failed ? `${id}-error` : undefined}
        placeholder="Ajouter un commentaire…"
        enterKeyHint="send"
        rows={1}
        onChange={(event) => setMessage(event.currentTarget.value)}
        onKeyDown={handleMessageKeyDown}
      />
      {failed && (
        <p id={`${id}-error`} className="rfw-composer-error" role="alert">
          L’envoi a échoué. Réessayez.
        </p>
      )}
      <div className="rfw-composer-actions">
        <button type="button" className="rfw-icon-action" disabled={sending} onClick={handleCancel}
          aria-label="Annuler" title="Annuler">
          <WidgetIcon name="close" />
        </button>
        <button type="submit" className="rfw-icon-action rfw-send" disabled={!cleanedMessage}
          aria-disabled={sending || undefined} aria-label={sending ? 'Envoi en cours…' : 'Envoyer'}
          title={sending ? 'Envoi en cours…' : 'Envoyer (Entrée)'}>
          <WidgetIcon name={sending ? 'pending' : 'send'} />
        </button>
      </div>
    </form>
  )
}
