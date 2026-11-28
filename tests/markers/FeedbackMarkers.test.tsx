import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Feedback } from '../../src/contracts.js'
import { AnchoredPanel } from '../../src/markers/AnchoredPanel.js'
import { FeedbackMarkers } from '../../src/markers/index.js'

const pageKey = '/commande'
const first = {
  id: '1',
  pageKey,
  target: { kind: 'feedback-id', value: 'payer' },
  message: '<img src=x onerror=alert(1)>',
} satisfies Feedback
const second = {
  ...first,
  id: '2',
  target: { kind: 'dom-id', value: 'pay' },
  message: 'Le libellé est ambigu.',
} satisfies Feedback

function mountTarget(parent: HTMLElement = document.body) {
  const target = document.createElement('button')
  target.id = 'pay'
  target.setAttribute('data-feedback-id', 'payer')
  const bounds = vi.spyOn(target, 'getBoundingClientRect').mockReturnValue(new DOMRect(60, 80, 80, 35))
  parent.append(target)
  return { target, bounds }
}

function setup(
  feedbacks: readonly Feedback[] = [first, second],
  onComment?: (element: Element) => void,
  launcherBounds?: DOMRect,
) {
  const widgetRoot = document.createElement('div')
  const fallbackFocus = document.createElement('button')
  if (launcherBounds) vi.spyOn(fallbackFocus, 'getBoundingClientRect').mockReturnValue(launcherBounds)
  document.body.append(fallbackFocus, widgetRoot)
  function widget(feedbacks: readonly Feedback[], route: string) {
    return (
      <StrictMode>
        <FeedbackMarkers
          widgetRoot={widgetRoot}
          pageKey={route}
          feedbacks={feedbacks}
          fallbackFocus={fallbackFocus}
          onComment={onComment}
        />
      </StrictMode>
    )
  }
  const view = render(widget(feedbacks, pageKey), { container: widgetRoot })
  return {
    widgetRoot,
    fallbackFocus,
    ...view,
    update: (comments: readonly Feedback[], route = pageKey) => view.rerender(widget(comments, route)),
  }
}

afterEach(() => {
  cleanup()
  document.body.replaceChildren()
})

describe('FeedbackMarkers', () => {
  it('groups resolved aliases, renders literal text, updates the open reader and restores marker focus', async () => {
    mountTarget()
    const widget = setup([first, second, { ...second, pageKey: '/autre' }])

    const marker = await screen.findByRole('button', { name: '2 commentaires' })
    fireEvent.click(marker)
    const reader = screen.getByRole('dialog', { name: 'Commentaires' })
    const closeButton = within(reader).getByRole('button', { name: 'Fermer les commentaires' })
    expect(document.activeElement).toBe(closeButton)
    expect(within(reader).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      first.message, second.message,
    ])
    expect(reader.querySelector('img')).toBeNull()

    widget.update([{ ...first, message: 'Texte actualisé' }])
    await waitFor(() => expect(within(reader).getByRole('listitem').textContent).toBe('Texte actualisé'))
    expect(marker.getAttribute('aria-label')).toBe('1 commentaire')
    fireEvent.keyDown(closeButton, { key: 'Escape' })
    expect(document.activeElement).toBe(marker)
    expect(screen.queryByRole('dialog')).toBeNull()

    fireEvent.click(marker)
    widget.update([], '/autre')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('button', { name: '1 commentaire' })).toBeNull()
    expect(document.activeElement).toBe(widget.fallbackFocus)
  })

  it('starts a new comment from the reader on the exact target under its marker', async () => {
    const { target, bounds } = mountTarget()
    bounds.mockReturnValue(new DOMRect(60, 80, 20, 20))
    const onComment = vi.fn()
    setup([first, second], onComment)

    fireEvent.click(await screen.findByRole('button', { name: '2 commentaires' }))
    const reader = screen.getByRole('dialog', { name: 'Commentaires' })
    fireEvent.click(within(reader).getByRole('button', { name: 'Commenter cet élément' }))

    expect(onComment).toHaveBeenCalledExactlyOnceWith(target)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('keeps the launcher and nearby marker hitboxes separate while preserving each reader', async () => {
    const { bounds } = mountTarget()
    const launcherBounds = new DOMRect(window.innerWidth - 60, window.innerHeight - 60, 44, 44)
    bounds.mockReturnValue(launcherBounds)

    const adjacent = mountTarget()
    adjacent.target.id = 'left'
    adjacent.target.setAttribute('data-feedback-id', 'left')
    adjacent.bounds.mockReturnValue(new DOMRect(2, 20, 12, 18))

    const neighbor = mountTarget()
    neighbor.target.id = 'neighbor'
    neighbor.target.setAttribute('data-feedback-id', 'neighbor')
    neighbor.bounds.mockReturnValue(new DOMRect(16, 20, 12, 18))

    const widget = setup([
      first,
      { ...first, id: 'left', target: { kind: 'dom-id', value: 'left' }, message: 'Premier repère' },
      { ...first, id: 'neighbor', target: { kind: 'dom-id', value: 'neighbor' }, message: 'Second repère' },
    ], undefined, launcherBounds)
    const markers = await screen.findAllByRole<HTMLButtonElement>('button', { name: '1 commentaire' })
    const markerBounds = markers.map(({ style }) =>
      new DOMRect(parseFloat(style.left), parseFloat(style.top), parseFloat(style.width), parseFloat(style.height)),
    )

    expect(markerBounds[1].left).toBe(0)
    expect(markerBounds[1].top).toBe(20)
    const hitboxes = [launcherBounds, ...markerBounds]
    for (const [index, box] of hitboxes.entries()) {
      for (const other of hitboxes.slice(index + 1)) {
        expect(box.right <= other.left || box.left >= other.right
          || box.bottom <= other.top || box.top >= other.bottom).toBe(true)
      }
    }

    for (const [index, message] of [first.message, 'Premier repère', 'Second repère'].entries()) {
      fireEvent.click(markers[index])
      const reader = screen.getByRole('dialog', { name: 'Commentaires' })
      expect(within(reader).getByRole('listitem').textContent).toBe(message)
      fireEvent.click(within(reader).getByRole('button', { name: 'Fermer les commentaires' }))
    }
    const onLauncherClick = vi.fn()
    widget.fallbackFocus.addEventListener('click', onLauncherClick)
    fireEvent.click(widget.fallbackFocus)
    expect(onLauncherClick).toHaveBeenCalledTimes(1)
  })

  it('resolves after a host remount, skips ambiguous keys and ignores markers and reader mutations', async () => {
    const { target } = mountTarget()
    const query = vi.spyOn(document, 'querySelectorAll')
    setup([first])
    const marker = await screen.findByRole('button', { name: '1 commentaire' })
    query.mockClear()
    fireEvent.click(marker)
    await act(async () => { await new Promise(requestAnimationFrame) })
    expect(query.mock.calls.filter(([selector]) => selector === '[data-feedback-id]')).toHaveLength(0)

    target.remove()
    await waitFor(() => expect(screen.queryByRole('button', { name: '1 commentaire' })).toBeNull())

    mountTarget()
    await screen.findByRole('button', { name: '1 commentaire' })
    const duplicate = mountTarget().target
    await waitFor(() => expect(screen.queryByRole('button', { name: '1 commentaire' })).toBeNull())

    duplicate.remove()
    await screen.findByRole('button', { name: '1 commentaire' })
  })

  it('tracks nested scroll, hides fully clipped targets and removes subscriptions on unmount', async () => {
    const clip = document.createElement('div')
    clip.style.overflow = 'hidden'
    clip.style.position = 'relative'
    Object.defineProperties(clip, { clientWidth: { value: 200 }, clientHeight: { value: 100 } })
    vi.spyOn(clip, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 100))
    document.body.append(clip)
    const { bounds } = mountTarget(clip)
    const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect')
    const removeListener = vi.spyOn(window, 'removeEventListener')
    const widget = setup([first])
    const marker = await screen.findByRole('button', { name: '1 commentaire' })
    expect(marker.style.top).toBe('80px')

    bounds.mockReturnValue(new DOMRect(60, 24, 80, 35))
    fireEvent.scroll(clip)
    await waitFor(() => expect(marker.style.top).toBe('24px'))

    bounds.mockReturnValue(new DOMRect(60, 150, 80, 35))
    fireEvent.scroll(clip)
    await waitFor(() => expect(screen.queryByRole('button', { name: '1 commentaire' })).toBeNull())

    disconnect.mockClear()
    removeListener.mockClear()
    widget.unmount()
    expect(disconnect).toHaveBeenCalled()
    expect(removeListener).toHaveBeenCalledWith('scroll', expect.any(Function), true)
  })
})

describe('AnchoredPanel', () => {
  it('keeps the open editor and focus usable when a host removes its reference', async () => {
    const { target } = mountTarget()
    const view = render(
      <AnchoredPanel reference={target}>
        <textarea aria-label="Commentaire" autoFocus defaultValue="Brouillon" />
      </AnchoredPanel>,
    )
    const field = screen.getByRole<HTMLTextAreaElement>('textbox')
    const panel = view.container.firstElementChild!
    await waitFor(() => expect(panel.classList.contains('rfw-anchored-panel--detached')).toBe(false))
    target.remove()
    await waitFor(() => expect(panel.classList.contains('rfw-anchored-panel--detached')).toBe(true))
    expect(document.activeElement).toBe(field)
    expect(field.value).toBe('Brouillon')
  })
})
