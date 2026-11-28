import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, SyntheticEvent } from 'react'
import { captureSelection, type TargetSelection } from './targets/index.js'

export function keepEventInsideWidget(event: SyntheticEvent) {
  event.stopPropagation()
}

export function useFeedbackSession() {
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  const launcher = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [selection, setSelection] = useState<TargetSelection | null>(null)
  const [focusPicker, setFocusPicker] = useState(true)

  function closeComposer() {
    setFocusPicker(false)
    setSelection(null)
    launcher.current?.focus({ preventScroll: true })
  }

  function exit() {
    setOpen(false)
    setFocusPicker(true)
    setSelection(null)
    launcher.current?.focus({ preventScroll: true })
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    event.stopPropagation()
    if (!open || event.nativeEvent.isComposing) return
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

  function commentOnTarget(element: Element) {
    if (!root) return
    const next = captureSelection(element, root)
    if (next) setSelection(next)
  }

  return {
    root, setRoot, launcher, open, selection, setSelection, focusPicker,
    toggle, closeComposer, exit, handleKeyDown, commentOnTarget,
  }
}

export function useFeedbackPortal(pageKey?: string) {
  const [body, setBody] = useState<HTMLElement | null>(null)
  useEffect(() => { setBody(document.body) }, [])
  if (!body) return null
  return { body, currentPage: pageKey ?? body.ownerDocument.location.pathname }
}
