import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent, KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { FeedbackDraft, FeedbackWidgetProps } from '../contracts.js'
import { isComposingKey } from '../keyboard.js'
import { submitCommentOnEnter } from './commentKeyboard.js'

export interface FeedbackComposerProps {
  widgetRoot?: HTMLElement
  selection: Omit<FeedbackDraft, 'message'>
  screenshot?: Promise<Blob | undefined>
  onSubmit: FeedbackWidgetProps['onSubmit']
  onCancel: () => void
  onSuccess: () => void
}

export function useFeedbackComposer({
  widgetRoot,
  selection,
  screenshot,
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
      if (event.key !== 'Escape' || isComposingKey(event) || event.defaultPrevented) return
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
      const attachment = screenshot ? await screenshot : undefined
      // Closing annotation mode can unmount the form while an image is loading.
      // Deliver the submitted draft only while its original page session is still mounted.
      if (!inputRef.current && !widgetRoot?.isConnected) return
      const draft = { ...selection, message: cleanedMessage }
      if (attachment) await onSubmit(draft, attachment)
      else await onSubmit(draft)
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
    submitCommentOnEnter(event, Boolean(cleanedMessage) && !submittingRef.current)
  }

  function handleMessageChange(event: ChangeEvent<HTMLTextAreaElement>) {
    setMessage(event.currentTarget.value)
  }

  return {
    id, inputRef, message, sending, failed, canSubmit: Boolean(cleanedMessage),
    handleSubmit, handleCancel, handleMessageChange, handleMessageKeyDown,
  }
}
