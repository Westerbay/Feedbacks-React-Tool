import { CommentForm } from './CommentForm.js'
import { useFeedbackComposer } from './useFeedbackComposer.js'
import type { FeedbackComposerProps } from './useFeedbackComposer.js'

export function FeedbackComposer(props: FeedbackComposerProps) {
  const {
    id, inputRef, message, sending, failed, canSubmit,
    handleSubmit, handleCancel, handleMessageChange, handleMessageKeyDown,
  } = useFeedbackComposer(props)

  return (
    <CommentForm
      id={id}
      inputRef={inputRef}
      message={message}
      pending={sending}
      failed={failed}
      canSubmit={canSubmit}
      onSubmit={handleSubmit}
      onCancel={handleCancel}
      onChange={handleMessageChange}
      onKeyDown={handleMessageKeyDown}
    />
  )
}
