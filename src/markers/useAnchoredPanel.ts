import { autoUpdate, computePosition, flip, offset, shift } from '@floating-ui/dom'
import type { Placement } from '@floating-ui/dom'
import { useEffect, useRef, useState } from 'react'
import { observeHostMutations, referenceClipping } from './geometry.js'

interface AnchorOptions {
  reference: Element | null
  widgetRoot?: HTMLElement
  placement: Placement
  highlightReference?: boolean
}

interface PanelPosition {
  reference: Element
  x: number
  y: number
  outline?: DOMRectReadOnly
}

export function useAnchoredPanel({ reference, widgetRoot, placement, highlightReference }: AnchorOptions) {
  const panelRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<PanelPosition | null>(null)

  useEffect(() => {
    const panel = panelRef.current
    const view = reference?.ownerDocument.defaultView
    if (!panel || !reference || !view) return

    let request = 0
    let frame: number | null = null
    function update() {
      if (!panel || !reference) return
      const version = ++request
      if (!reference.isConnected) {
        setPosition(null)
        return
      }
      void computePosition(reference, panel, {
        placement,
        strategy: 'fixed',
        middleware: [
          offset(6),
          flip({ padding: 8, fallbackAxisSideDirection: 'end' }),
          shift({ padding: 8, crossAxis: true }),
          referenceClipping,
        ],
      }).then(({ x, y, middlewareData }) => {
        if (version === request && reference.isConnected) {
          const bounds: DOMRectReadOnly | null = middlewareData.referenceClipping.visibleBounds
          if (!bounds) {
            setPosition(null)
            return
          }
          const outline = highlightReference ? bounds : undefined
          setPosition((current) => {
            if (current?.reference === reference && current.x === x && current.y === y) {
              const previous = current.outline
              const sameOutline = outline
                ? previous?.x === outline.x && previous.y === outline.y
                  && previous.width === outline.width && previous.height === outline.height
                : previous === undefined
              if (sameOutline) return current
            }
            return { reference, x, y, outline }
          })
        }
      })
    }

    let disconnectPosition: (() => void) | undefined
    function observeReference() {
      if (!panel || !reference) return
      if (reference.isConnected) {
        if (disconnectPosition) update()
        else disconnectPosition = autoUpdate(reference, panel, update)
      } else {
        disconnectPosition?.()
        disconnectPosition = undefined
        update()
      }
    }
    const observer = observeHostMutations(reference.ownerDocument, widgetRoot, () => {
      if (frame !== null) return
      frame = view.requestAnimationFrame(() => {
        frame = null
        observeReference()
      })
    })
    observeReference()

    return () => {
      request++
      observer.disconnect()
      disconnectPosition?.()
      if (frame !== null) view.cancelAnimationFrame(frame)
    }
  }, [reference, widgetRoot, placement, highlightReference])

  const anchored = !!position && position.reference === reference && reference.isConnected
  return { panelRef, position: anchored ? position : null }
}
