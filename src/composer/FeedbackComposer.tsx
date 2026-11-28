import { WidgetIcon } from '../WidgetIcon.js'
import { useFeedbackComposer } from './useFeedbackComposer.js'
import type { FeedbackComposerProps } from './useFeedbackComposer.js'

export function FeedbackComposer(props: FeedbackComposerProps) {
  const {
    id, inputRef, message, sending, failed, canSubmit,
    handleSubmit, handleCancel, handleMessageChange, handleMessageKeyDown,
  } = useFeedbackComposer(props)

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
        onChange={handleMessageChange}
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
        <button type="submit" className="rfw-icon-action rfw-send" disabled={!canSubmit}
          aria-disabled={sending || undefined} aria-label={sending ? 'Envoi en cours…' : 'Envoyer'}
          title={sending ? 'Envoi en cours…' : 'Envoyer (Entrée)'}>
          <WidgetIcon name={sending ? 'pending' : 'send'} />
        </button>
      </div>
    </form>
  )
}
