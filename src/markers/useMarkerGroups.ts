import { autoUpdate, computePosition } from '@floating-ui/dom'
import { useEffect, useRef, useState } from 'react'
import type { Feedback } from '../contracts.js'
import { resolveTarget } from '../targets/index.js'
import { observeHostMutations, referenceClipping, viewportBounds } from './geometry.js'

import { placeMarkers } from './markerPlacement.js'
import type { MarkerPlacement } from './markerPlacement.js'

interface MarkerGroup {
  element: Element
  comments: Feedback[]
}
export interface VisibleMarkerGroup extends MarkerGroup, MarkerPlacement {
  id: number
  bounds: DOMRect
}

export function useMarkerGroups(widgetRoot: HTMLElement, pageKey: string, feedbacks: readonly Feedback[], launcher?: HTMLElement | null) {
  const ids = useRef(new WeakMap<Element, number>())
  const nextId = useRef(0)
  const [markers, setMarkers] = useState<VisibleMarkerGroup[]>([])

  useEffect(() => {
    const document = widgetRoot.ownerDocument
    const view = document.defaultView
    const comments = feedbacks.filter((feedback) => feedback.pageKey === pageKey)
    if (!view || comments.length === 0) {
      setMarkers([])
      return
    }

    const subscriptions = new Map<Element, () => void>()
    let groups: MarkerGroup[] = []
    let measurement = 0
    let resolveOnFrame = false
    let frame: number | null = null
    function scheduleMeasure() {
      if (!view || frame !== null) return
      frame = view.requestAnimationFrame(() => {
        frame = null
        if (resolveOnFrame) {
          resolveOnFrame = false
          resolveGroups()
        }
        void measure()
      })
    }

    function resolveGroups() {
      const byElement = new Map<Element, Feedback[]>()
      for (const feedback of comments) {
        const element = resolveTarget(document, feedback.target, widgetRoot)
        if (!element) continue
        const list = byElement.get(element)
        if (list) list.push(feedback)
        else byElement.set(element, [feedback])
      }
      groups = Array.from(byElement, ([element, comments]) => ({ element, comments }))
      for (const [element, unsubscribe] of subscriptions) {
        if (byElement.has(element)) continue
        unsubscribe()
        subscriptions.delete(element)
      }
      for (const { element } of groups) {
        if (!subscriptions.has(element)) {
          subscriptions.set(element, autoUpdate(element, null, scheduleMeasure, {
            ancestorScroll: false,
            ancestorResize: false,
          }))
        }
      }
    }

    async function measure() {
      if (!view) return
      const version = ++measurement
      const next = await Promise.all(groups.map(async (group): Promise<Omit<VisibleMarkerGroup, keyof MarkerPlacement> | null> => {
        const { middlewareData } = await computePosition(group.element, widgetRoot, {
          strategy: 'fixed',
          middleware: [referenceClipping],
        })
        const bounds: DOMRect | null = middlewareData.referenceClipping.visibleBounds
        if (!bounds || !group.element.isConnected) return null

        let id = ids.current.get(group.element)
        if (id === undefined) {
          id = nextId.current++
          ids.current.set(group.element, id)
        }
        return {
          ...group,
          id,
          bounds,
        }
      }))
      if (version !== measurement) return
      const visible = next.filter((group) => group !== null)
      const placements = placeMarkers(
        visible.map(({ bounds }) => bounds),
        viewportBounds(view),
        launcher?.getBoundingClientRect(),
      )
      setMarkers(visible.map((group, index) => ({ ...group, ...placements[index] })))
    }

    const observer = observeHostMutations(document, widgetRoot, () => {
      resolveOnFrame = true
      scheduleMeasure()
    })
    view.addEventListener('scroll', scheduleMeasure, true)
    view.addEventListener('resize', scheduleMeasure)
    view.visualViewport?.addEventListener('scroll', scheduleMeasure)
    view.visualViewport?.addEventListener('resize', scheduleMeasure)
    resolveGroups()
    void measure()

    return () => {
      measurement++
      observer.disconnect()
      for (const unsubscribe of subscriptions.values()) unsubscribe()
      view.removeEventListener('scroll', scheduleMeasure, true)
      view.removeEventListener('resize', scheduleMeasure)
      view.visualViewport?.removeEventListener('scroll', scheduleMeasure)
      view.visualViewport?.removeEventListener('resize', scheduleMeasure)
      if (frame !== null) view.cancelAnimationFrame(frame)
    }
  }, [feedbacks, launcher, pageKey, widgetRoot])

  return markers
}
