import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, SyntheticEvent } from 'react'
import type { FeedbackWidgetProps } from './contracts.js'
import { isComposingKey } from './keyboard.js'
import { captureSelection, type TargetSelection } from './targets/index.js'
import { captureFeedbackScreenshot } from './targets/captureFeedbackScreenshot.js'

type FeedbackSelection = TargetSelection & { screenshot?: Promise<Blob | undefined> }

export function keepEventInsideWidget(event: SyntheticEvent) {
  event.stopPropagation()
}

export function useFeedbackSession(captureScreenshot = false, screenshotScope?: FeedbackWidgetProps['screenshotScope']) {
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  const launcher = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [selection, setSelection] = useState<FeedbackSelection | null>(null)
  const [focusPicker, setFocusPicker] = useState(true)

  function closeComposer() {
    setFocusPicker(false)
    setSelection(null)
    if (root?.contains(root.ownerDocument.activeElement)) {
      launcher.current?.focus({ preventScroll: true })
    }
  }

  function exit() {
    setOpen(false)
    setFocusPicker(true)
    setSelection(null)
    launcher.current?.focus({ preventScroll: true })
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    event.stopPropagation()
    if (!open || isComposingKey(event.nativeEvent)) return
    if (event.key === 'Escape' && !selection) {
      event.preventDefault()
      exit()
    }
    if (event.key !== 'Tab' || selection || !root) return
    // The picker covers the page. Tab stays among its tools until Escape.
    const controls = root.querySelectorAll<HTMLElement>('button:not(:disabled), [tabindex="0"]')
    const first = controls[0]
    const last = controls[controls.length - 1]
    if (event.shiftKey && event.target === first) {
      event.preventDefault()
      last?.focus()
    } else if (!event.shiftKey && event.target === last) {
      event.preventDefault()
      first?.focus()
    }
  }

  function toggle() {
    if (open) exit()
    else setOpen(true)
  }

  function selectTarget(target: TargetSelection) {
    const screenshot = captureScreenshot ? captureFeedbackScreenshot(target.element, screenshotScope) : undefined
    setSelection({ ...target, screenshot })
  }

  function commentOnTarget(element: Element) {
    if (!root) return
    const next = captureSelection(element, root)
    if (next) selectTarget(next)
  }

  return {
    root, setRoot, launcher, open, selection, selectTarget, focusPicker,
    toggle, closeComposer, exit, handleKeyDown, commentOnTarget,
  }
}

export function useFeedbackPortal(pageKey?: string) {
  const [body, setBody] = useState<HTMLElement | null>(null)
  useEffect(() => { setBody(document.body) }, [])
  if (!body) return null
  return { body, currentPage: pageKey ?? body.ownerDocument.location.pathname }
}

export function useCommentMutations() {
  const running = useRef(new Set<string>())
  const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(() => new Set())

  async function run(id: string, action: () => void | Promise<void>) {
    if (running.current.has(id)) return false

    // Keep the lock when a reader closes or the widget changes pages.
    running.current.add(id)
    setPendingIds(new Set(running.current))
    try {
      await action()
      return true
    } finally {
      running.current.delete(id)
      setPendingIds(new Set(running.current))
    }
  }

  return { pendingIds, run }
}

export type CommentMutations = ReturnType<typeof useCommentMutations>
