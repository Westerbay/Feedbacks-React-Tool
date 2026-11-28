'use client'

import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, SyntheticEvent } from 'react'
import { createPortal } from 'react-dom'
import type { FeedbackWidgetProps } from './contracts.js'
import { FeedbackComposer } from './composer/FeedbackComposer.js'
import { FeedbackInspector } from './inspector/FeedbackInspector.js'
import { captureSelection, type TargetSelection } from './targets/index.js'
import { FeedbackMarkers } from './markers/index.js'
import { AnchoredPanel } from './markers/AnchoredPanel.js'
import { WidgetIcon } from './WidgetIcon.js'

type SessionProps = Omit<FeedbackWidgetProps, 'enabled' | 'pageKey'> & { pageKey: string }

function keepEventInsideWidget(event: SyntheticEvent) {
  event.stopPropagation()
}

function FeedbackSession({ pageKey, feedbacks, onSubmit }: SessionProps) {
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

  return (
    <div
      ref={setRoot}
      className="rfw-root"
      onClick={keepEventInsideWidget}
      onDoubleClick={keepEventInsideWidget}
      onPointerDown={keepEventInsideWidget}
      onPointerUp={keepEventInsideWidget}
      onKeyDown={handleKeyDown}
      onKeyUp={keepEventInsideWidget}
    >
      <button
        className="rfw-launcher"
        ref={launcher}
        type="button"
        aria-label={open ? 'Quitter le mode feedback' : 'Ouvrir le mode feedback'}
        title={open ? 'Quitter le mode feedback' : 'Commenter cette page'}
        aria-pressed={open}
        onClick={() => open ? exit() : setOpen(true)}
      >
        <WidgetIcon name={open ? 'close' : 'bubble'} />
      </button>
      {root && open && (selection ? (
        <AnchoredPanel reference={selection.element} widgetRoot={root} className="rfw-composer-panel"
          highlightReference role="dialog" aria-label="Nouveau commentaire">
          <FeedbackComposer
            widgetRoot={root}
            selection={{ pageKey, target: selection.target, bounds: selection.bounds }}
            onSubmit={onSubmit}
            onCancel={closeComposer}
            onSuccess={closeComposer}
          />
        </AnchoredPanel>
      ) : (
        <>
          <FeedbackInspector
            widgetRoot={root}
            focusOnMount={focusPicker}
            onSelect={setSelection}
            onExit={exit}
          />
          <FeedbackMarkers
            widgetRoot={root}
            pageKey={pageKey}
            feedbacks={feedbacks}
            fallbackFocus={launcher.current}
            onComment={(element) => {
              const next = captureSelection(element, root)
              if (next) setSelection(next)
            }}
          />
        </>
      ))}
    </div>
  )
}

function FeedbackPortal({ pageKey, ...props }: Omit<FeedbackWidgetProps, 'enabled'>) {
  const [body, setBody] = useState<HTMLElement | null>(null)
  useEffect(() => { setBody(document.body) }, [])
  if (!body) return null
  const currentPage = pageKey ?? body.ownerDocument.location.pathname
  return createPortal(<FeedbackSession key={currentPage} {...props} pageKey={currentPage} />, body)
}

export function FeedbackWidget({ enabled, ...props }: FeedbackWidgetProps) {
  return enabled ? <FeedbackPortal {...props} /> : null
}
