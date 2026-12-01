import { useId, useLayoutEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent, KeyboardEvent, RefObject } from 'react'
import { submitCommentOnEnter } from '../composer/commentKeyboard.js'
import { isComposingKey } from '../keyboard.js'
import type { Feedback, FeedbackActions } from '../contracts.js'
import type { CommentMutations } from '../useFeedbackWidget.js'

export interface FeedbackCommentProps extends FeedbackActions {
  comment: Feedback
  readerCloseButton: RefObject<HTMLButtonElement | null>
  commentMutations: CommentMutations
}

type Mode = 'closed' | 'edit' | 'delete'

export function useCommentActions({
  comment, onEdit, onDelete, canEdit, canDelete, readerCloseButton, commentMutations,
}: FeedbackCommentProps) {
  const id = useId()
  const rowRef = useRef<HTMLLIElement>(null)
  const editButton = useRef<HTMLButtonElement>(null)
  const deleteButton = useRef<HTMLButtonElement>(null)
  const focusWhenClosed = useRef<RefObject<HTMLButtonElement | null> | null>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const [mode, setMode] = useState<Mode>('closed')
  const [failed, setFailed] = useState(false)
  const [draft, setDraft] = useState('')

  const edit = onEdit && (canEdit?.(comment) ?? true) ? onEdit : undefined
  const remove = onDelete && (canDelete?.(comment) ?? true) ? onDelete : undefined
  const visibleMode = (mode === 'edit' && !edit) || (mode === 'delete' && !remove) ? 'closed' : mode
  const pending = commentMutations.pendingIds.has(comment.id)
  const cleanedMessage = draft.trim()
  const canSave = Boolean(cleanedMessage) && cleanedMessage !== comment.message

  useLayoutEffect(() => {
    if (visibleMode === 'closed' && mode !== 'closed') {
      setMode('closed')
      setFailed(false)
      const document = rowRef.current?.ownerDocument
      if (document?.activeElement === document?.body) {
        readerCloseButton.current?.focus({ preventScroll: true })
      }
    }
    if (visibleMode === 'edit') input.current?.focus()
    if (visibleMode === 'delete') cancel.current?.focus()
    if (visibleMode === 'closed' && focusWhenClosed.current) {
      const destination = focusWhenClosed.current.current ?? readerCloseButton.current
      focusWhenClosed.current = null
      destination?.focus({ preventScroll: true })
    }
  }, [visibleMode, mode, readerCloseButton])

  function close() {
    if (pending) return
    focusWhenClosed.current = visibleMode === 'delete' ? deleteButton : editButton
    setMode('closed')
    setFailed(false)
  }

  function startEdit() {
    setDraft(comment.message)
    setFailed(false)
    setMode('edit')
  }

  function startDelete() {
    setFailed(false)
    setMode('delete')
  }

  async function runAction(action: () => void | Promise<void>, focusAfterSuccess = editButton) {
    const row = rowRef.current
    const document = row?.ownerDocument
    const wasFocused = row?.contains(document?.activeElement ?? null)
    try {
      const ran = await commentMutations.run(comment.id, action)
      if (!ran) return
    } catch {
      if (rowRef.current) setFailed(true)
      return
    }

    const shouldRestoreFocus = wasFocused && (row?.contains(document?.activeElement ?? null)
      || document?.activeElement === document?.body)
    if (rowRef.current) {
      if (shouldRestoreFocus) focusWhenClosed.current = focusAfterSuccess
      setMode('closed')
      setFailed(false)
    } else if (shouldRestoreFocus) {
      focusAfterSuccess.current?.focus({ preventScroll: true })
    }
  }

  function handleEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    event.stopPropagation()
    if (edit && canSave) void runAction(() => edit(comment.id, cleanedMessage))
  }

  function handleDelete() {
    if (remove) void runAction(() => remove(comment.id), readerCloseButton)
  }

  function handleDraftChange(event: ChangeEvent<HTMLTextAreaElement>) {
    setDraft(event.currentTarget.value)
  }

  function handleDraftKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    submitCommentOnEnter(event, canSave && !pending)
  }

  function handleEscape(event: KeyboardEvent<HTMLLIElement>) {
    if (event.key !== 'Escape' || visibleMode === 'closed' || isComposingKey(event.nativeEvent)) return
    event.preventDefault()
    event.stopPropagation()
    close()
  }

  return {
    id, rowRef, editButton, deleteButton, input, cancel, draft, canSave,
    mode: visibleMode, pending, failed,
    editAllowed: Boolean(edit), deleteAllowed: Boolean(remove),
    close, startEdit, startDelete, handleEdit, handleDelete,
    handleDraftChange, handleDraftKeyDown, handleEscape,
  }
}
