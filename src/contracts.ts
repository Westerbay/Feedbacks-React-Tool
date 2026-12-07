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

export interface FeedbackActions {
  onEdit?: (id: string, message: string) => void | Promise<void>
  onDelete?: (id: string) => void | Promise<void>
  canEdit?: (feedback: Feedback) => boolean
  canDelete?: (feedback: Feedback) => boolean
}

export interface FeedbackWidgetProps extends FeedbackActions {
  enabled: boolean
  captureScreenshot?: boolean
  /** Allow new drafts to use the selected element’s HTML id. Defaults to true. */
  allowDomIdTargets?: boolean
  feedbacks: readonly Feedback[]
  onSubmit: (draft: FeedbackDraft, screenshot?: Blob) => void | Promise<void>
  pageKey?: string
}
