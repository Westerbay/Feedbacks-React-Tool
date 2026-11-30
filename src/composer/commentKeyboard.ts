import type { KeyboardEvent } from 'react'

export function isComposingComment(event: KeyboardEvent) {
  // Some browsers end IME composition before dispatching the confirming keydown.
  return event.nativeEvent.isComposing || event.keyCode === 229
}

export function submitCommentOnEnter(event: KeyboardEvent<HTMLTextAreaElement>, canSubmit: boolean) {
  if (event.key !== 'Enter' || event.shiftKey || event.defaultPrevented || isComposingComment(event)) return

  event.preventDefault()
  if (!event.repeat && canSubmit) event.currentTarget.form?.requestSubmit()
}
