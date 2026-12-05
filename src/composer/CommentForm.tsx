import type { ChangeEvent, FormEvent, KeyboardEvent, RefObject } from 'react'
import { WidgetIcon } from '../WidgetIcon.js'

const copy = {
  create: {
    label: 'Add a comment',
    submit: 'Send',
    pending: 'Sending…',
    error: 'Could not send the comment. Try again.',
    enterKeyHint: 'send',
  },
  edit: {
    label: 'Edit comment',
    submit: 'Save',
    pending: 'Saving…',
    error: 'Could not save the edit. Try again.',
    enterKeyHint: 'done',
  },
} as const

interface CommentFormProps {
  id: string
  mode?: keyof typeof copy
  inputRef: RefObject<HTMLTextAreaElement | null>
  message: string
  pending: boolean
  failed: boolean
  canSubmit: boolean
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onCancel: () => void
  onChange: (event: ChangeEvent<HTMLTextAreaElement>) => void
  onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void
}

export function CommentForm({
  id, mode = 'create', inputRef, message, pending, failed, canSubmit, onSubmit, onCancel, onChange, onKeyDown,
}: CommentFormProps) {
  const labels = copy[mode]

  return (
    <form aria-labelledby={`${id}-title`} className="rfw-inline-panel rfw-composer" onSubmit={onSubmit}>
      <label id={`${id}-title`} htmlFor={`${id}-message`} className="rfw-sr-only">
        {labels.label}
      </label>
      <textarea
        id={`${id}-message`}
        ref={inputRef}
        className="rfw-composer-input"
        value={message}
        readOnly={pending}
        aria-describedby={failed ? `${id}-error` : undefined}
        placeholder={`${labels.label}…`}
        enterKeyHint={labels.enterKeyHint}
        rows={1}
        onChange={onChange}
        onKeyDown={onKeyDown}
      />
      {failed && (
        <p id={`${id}-error`} className="rfw-inline-error" role="alert">
          {labels.error}
        </p>
      )}
      <div className="rfw-inline-actions">
        <button type="button" className="rfw-icon-action" disabled={pending} onClick={onCancel}
          aria-label="Cancel" title="Cancel">
          <WidgetIcon name="close" />
        </button>
        <button type="submit" className="rfw-icon-action rfw-round-action" disabled={!canSubmit}
          aria-disabled={pending || undefined} aria-label={pending ? labels.pending : labels.submit}
          title={pending ? labels.pending : `${labels.submit} (Enter)`}>
          <WidgetIcon name={pending ? 'pending' : 'send'} />
        </button>
      </div>
    </form>
  )
}
