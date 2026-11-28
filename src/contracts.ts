export type FeedbackTarget =
  | { kind: 'feedback-id' | 'dom-id'; value: string }
  | { kind: 'path'; steps: readonly { tag: string; index: number }[] }

export interface Feedback {
  id: string
  pageKey: string
  target: FeedbackTarget
  message: string
}

export type FeedbackDraft = Omit<Feedback, 'id'> & {
  bounds: { x: number; y: number; width: number; height: number }
}

export interface FeedbackWidgetProps {
  enabled: boolean
  feedbacks: readonly Feedback[]
  onSubmit: (draft: FeedbackDraft) => void | Promise<void>
  pageKey?: string
}
