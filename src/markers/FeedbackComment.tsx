import { Pencil, Trash2 } from 'lucide-react'
import { WidgetIcon } from '../WidgetIcon.js'
import { CommentForm } from '../composer/CommentForm.js'
import { useCommentActions } from './useCommentActions.js'
import type { FeedbackCommentProps } from './useCommentActions.js'

export function FeedbackComment(props: FeedbackCommentProps) {
  const {
    id, rowRef, editButton, deleteButton, input, cancel, draft, canSave, mode, pending, failed, editAllowed, deleteAllowed,
    close, startEdit, startDelete, handleEdit, handleDelete,
    handleDraftChange, handleDraftKeyDown, handleEscape,
  } = useCommentActions(props)
  return (
    <li ref={rowRef} className="rfw-comment" aria-busy={pending || undefined} onKeyDown={handleEscape}>
      {mode === 'closed' && (
        <div className="rfw-comment-heading">
          <span className="rfw-comment-text">{props.comment.message}</span>
          {(editAllowed || deleteAllowed) && (
            <div className="rfw-comment-tools">
              {editAllowed && (
                <button
                  ref={editButton}
                  className="rfw-icon-action"
                  type="button"
                  aria-label="Modifier le commentaire"
                  disabled={pending}
                  title="Modifier"
                  onClick={startEdit}
                >
                  <Pencil size={14} strokeWidth={1.75} aria-hidden="true" />
                </button>
              )}
              {deleteAllowed && (
                <button
                  ref={deleteButton}
                  className="rfw-icon-action rfw-comment-delete"
                  type="button"
                  aria-label="Supprimer le commentaire"
                  disabled={pending}
                  title="Supprimer"
                  onClick={startDelete}
                >
                  <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </div>
      )}
      {mode === 'edit' && (
        <CommentForm
          id={id}
          mode="edit"
          inputRef={input}
          message={draft}
          pending={pending}
          failed={failed}
          canSubmit={canSave}
          onSubmit={handleEdit}
          onCancel={close}
          onChange={handleDraftChange}
          onKeyDown={handleDraftKeyDown}
        />
      )}
      {mode === 'delete' && (
        <div
          className="rfw-inline-panel rfw-comment-confirm"
          role="group"
          aria-labelledby={`${id}-confirmation`}
          aria-describedby={`${id}-preview`}
        >
          <div className="rfw-comment-confirm-copy">
            <p id={`${id}-confirmation`} className="rfw-comment-confirm-title">Supprimer ce commentaire ?</p>
            <p id={`${id}-preview`} className="rfw-comment-confirm-preview">{props.comment.message}</p>
          </div>
          <div className="rfw-inline-actions">
            <button
              ref={cancel}
              className="rfw-icon-action"
              type="button"
              disabled={pending}
              aria-label="Annuler"
              title="Annuler"
              onClick={close}
            >
              <WidgetIcon name="close" />
            </button>
            <button
              className="rfw-icon-action rfw-round-action"
              type="button"
              aria-label={pending ? 'Suppression…' : 'Confirmer la suppression'}
              title={pending ? 'Suppression…' : 'Supprimer'}
              aria-disabled={pending || undefined}
              onClick={handleDelete}
            >
              {pending ? <WidgetIcon name="pending" /> : <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />}
            </button>
          </div>
          {failed && <p className="rfw-inline-error" role="alert">La suppression a échoué. Réessayez.</p>}
        </div>
      )}
    </li>
  )
}
