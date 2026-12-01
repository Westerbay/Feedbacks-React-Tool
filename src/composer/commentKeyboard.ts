import type { KeyboardEvent } from 'react'
import { isComposingKey } from '../keyboard.js'

export function submitCommentOnEnter(event: KeyboardEvent<HTMLTextAreaElement>, canSubmit: boolean) {
  if (event.key !== 'Enter' || event.shiftKey || event.defaultPrevented || isComposingKey(event.nativeEvent)) return

  event.preventDefault()
  if (!event.repeat && canSubmit) event.currentTarget.form?.requestSubmit()
}
