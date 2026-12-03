'use client'

import { createPortal } from 'react-dom'
import type { FeedbackWidgetProps } from './contracts.js'
import { FeedbackComposer } from './composer/FeedbackComposer.js'
import { FeedbackInspector } from './inspector/FeedbackInspector.js'
import { FeedbackMarkers } from './markers/index.js'
import { AnchoredPanel } from './markers/AnchoredPanel.js'
import { WidgetIcon } from './WidgetIcon.js'
import { keepEventInsideWidget, useCommentMutations, useFeedbackPortal, useFeedbackSession } from './useFeedbackWidget.js'
import type { CommentMutations } from './useFeedbackWidget.js'

type PortalProps = Omit<FeedbackWidgetProps, 'enabled'> & { commentMutations: CommentMutations }
type SessionProps = PortalProps & { pageKey: string }

function FeedbackSession({ pageKey, feedbacks, onSubmit, commentMutations, captureScreenshot, screenshotScope, ...actions }: SessionProps) {
  const {
    root, setRoot, launcher, open, selection, selectTarget, focusPicker,
    toggle, closeComposer, exit, handleKeyDown, commentOnTarget,
  } = useFeedbackSession(captureScreenshot, screenshotScope)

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
        onClick={toggle}
      >
        <WidgetIcon name={open ? 'close' : 'bubble'} />
      </button>
      {root && open && (selection ? (
        <AnchoredPanel reference={selection.element} widgetRoot={root} className="rfw-composer-panel"
          highlightReference role="dialog" aria-label="Nouveau commentaire">
          <FeedbackComposer
            widgetRoot={root}
            selection={{ pageKey, target: selection.target, bounds: selection.bounds }}
            screenshot={selection.screenshot}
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
            onSelect={selectTarget}
            onExit={exit}
          />
          <FeedbackMarkers
            {...actions}
            widgetRoot={root}
            pageKey={pageKey}
            feedbacks={feedbacks}
            commentMutations={commentMutations}
            fallbackFocus={launcher.current}
            onComment={commentOnTarget}
          />
        </>
      ))}
    </div>
  )
}

function FeedbackPortal({ pageKey, ...props }: PortalProps) {
  const portal = useFeedbackPortal(pageKey)
  if (!portal) return null
  const { body, currentPage } = portal
  return createPortal(<FeedbackSession key={currentPage} {...props} pageKey={currentPage} />, body)
}

export function FeedbackWidget({ enabled, ...props }: FeedbackWidgetProps) {
  const commentMutations = useCommentMutations()
  return enabled ? <FeedbackPortal {...props} commentMutations={commentMutations} /> : null
}
