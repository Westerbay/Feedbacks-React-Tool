import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Feedback, FeedbackActions } from '../../src/contracts.js'
import { AnchoredPanel } from '../../src/markers/AnchoredPanel.js'
import { FeedbackMarkers } from '../../src/markers/index.js'
import { useCommentMutations } from '../../src/useFeedbackWidget.js'

const pageKey = '/checkout'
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
  message: 'The label is unclear.',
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
  actions?: FeedbackActions,
) {
  const widgetRoot = document.createElement('div')
  const fallbackFocus = document.createElement('button')
  if (launcherBounds) vi.spyOn(fallbackFocus, 'getBoundingClientRect').mockReturnValue(launcherBounds)
  document.body.append(fallbackFocus, widgetRoot)
  function MarkerHarness({ feedbacks, route }: { feedbacks: readonly Feedback[]; route: string }) {
    const commentMutations = useCommentMutations()
    return (
      <FeedbackMarkers
        {...actions}
        widgetRoot={widgetRoot}
        pageKey={route}
        feedbacks={feedbacks}
        commentMutations={commentMutations}
        fallbackFocus={fallbackFocus}
        onComment={onComment}
      />
    )
  }
  function widget(feedbacks: readonly Feedback[], route: string) {
    return <StrictMode><MarkerHarness feedbacks={feedbacks} route={route} /></StrictMode>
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

    const marker = await screen.findByRole('button', { name: '2 comments' })
    fireEvent.click(marker)
    const reader = screen.getByRole('dialog', { name: 'Comments' })
    const closeButton = within(reader).getByRole('button', { name: 'Close comments' })
    expect(document.activeElement).toBe(closeButton)
    expect(within(reader).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      first.message, second.message,
    ])
    expect(reader.querySelector('img')).toBeNull()

    widget.update([{ ...first, message: 'Updated text' }])
    await waitFor(() => expect(within(reader).getByRole('listitem').textContent).toBe('Updated text'))
    expect(marker.getAttribute('aria-label')).toBe('1 comment')
    fireEvent.keyDown(closeButton, { key: 'Escape' })
    expect(document.activeElement).toBe(marker)
    expect(screen.queryByRole('dialog')).toBeNull()

    fireEvent.click(marker)
    widget.update([], '/autre')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('button', { name: '1 comment' })).toBeNull()
    expect(document.activeElement).toBe(widget.fallbackFocus)
  })

  it('starts a new comment from the reader on the exact target under its marker', async () => {
    const { target, bounds } = mountTarget()
    bounds.mockReturnValue(new DOMRect(60, 80, 20, 20))
    const onComment = vi.fn()
    setup([first, second], onComment)

    fireEvent.click(await screen.findByRole('button', { name: '2 comments' }))
    const reader = screen.getByRole('dialog', { name: 'Comments' })
    fireEvent.click(within(reader).getByRole('button', { name: 'Comment on this element' }))

    expect(onComment).toHaveBeenCalledExactlyOnceWith(target)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('shows permitted actions only and keeps a failed edit until it is retried', async () => {
    mountTarget()
    const onEdit = vi.fn().mockRejectedValueOnce(new Error('edit rejected')).mockResolvedValueOnce(undefined)
    const onDelete = vi.fn()
    const widget = setup([first, second], undefined, undefined, {
      onEdit,
      onDelete,
      canEdit: (comment) => comment.id === second.id,
      canDelete: () => false,
    })
    fireEvent.click(await screen.findByRole('button', { name: '2 comments' }))
    const reader = within(screen.getByRole('dialog', { name: 'Comments' }))
    const [readOnly, editable] = reader.getAllByRole('listitem').map((element) => within(element))
    expect(readOnly.queryByRole('button')).toBeNull()
    expect(editable.queryByRole('button', { name: 'Delete comment' })).toBeNull()
    fireEvent.click(editable.getByRole('button', { name: 'Edit comment' }))
    const editor = editable.getByRole<HTMLTextAreaElement>('textbox')
    expect(editor.value).toBe(second.message)
    expect(document.activeElement).toBe(editor)

    fireEvent.change(editor, { target: { value: '  Corrected label.  ' } })
    fireEvent.keyDown(editor, { key: 'Enter' })
    expect(await editable.findByRole('alert')).toHaveProperty('textContent', 'Could not save the edit. Try again.')
    expect(editor.value).toBe('  Corrected label.  ')
    expect(onEdit).toHaveBeenNthCalledWith(1, second.id, 'Corrected label.')
    fireEvent.click(editable.getByRole('button', { name: 'Save' }))
    await editable.findByText(second.message)
    expect(onEdit).toHaveBeenNthCalledWith(2, second.id, 'Corrected label.')
    expect(onDelete).not.toHaveBeenCalled()

    widget.update([first, { ...second, message: 'Corrected label.' }])
    expect(await editable.findByText('Corrected label.')).toBeTruthy()
  })

  it('requires confirmation before deletion and waits for feedbacks before removing the marker', async () => {
    mountTarget()
    const onDelete = vi.fn().mockRejectedValueOnce(new Error('delete rejected')).mockResolvedValueOnce(undefined)
    const widget = setup([second], undefined, undefined, { onDelete })
    const marker = await screen.findByRole('button', { name: '1 comment' })
    fireEvent.click(marker)
    const reader = within(screen.getByRole('dialog', { name: 'Comments' }))
    expect(reader.queryByRole('button', { name: 'Edit comment' })).toBeNull()
    fireEvent.click(reader.getByRole('button', { name: 'Delete comment' }))
    const confirmation = within(reader.getByRole('group', { name: 'Delete this comment?' }))
    expect(document.activeElement).toBe(confirmation.getByRole('button', { name: 'Cancel' }))
    expect(onDelete).not.toHaveBeenCalled()
    fireEvent.keyDown(confirmation.getByRole('button', { name: 'Cancel' }), { key: 'Escape' })
    expect(document.activeElement).toBe(reader.getByRole('button', { name: 'Delete comment' }))
    expect(onDelete).not.toHaveBeenCalled()

    fireEvent.click(reader.getByRole('button', { name: 'Delete comment' }))
    fireEvent.click(reader.getByRole('button', { name: 'Confirm deletion' }))
    expect(await reader.findByRole('alert')).toHaveProperty('textContent', 'Could not delete the comment. Try again.')
    expect(reader.getByText(second.message)).toBeTruthy()
    fireEvent.click(reader.getByRole('button', { name: 'Confirm deletion' }))
    await waitFor(() => expect(reader.queryByRole('group')).toBeNull())
    expect(onDelete).toHaveBeenCalledTimes(2)
    expect(onDelete).toHaveBeenLastCalledWith(second.id)
    expect(marker.isConnected).toBe(true)
    widget.update([])
    await waitFor(() => expect(marker.isConnected).toBe(false))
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
      { ...first, id: 'left', target: { kind: 'dom-id', value: 'left' }, message: 'First marker' },
      { ...first, id: 'neighbor', target: { kind: 'dom-id', value: 'neighbor' }, message: 'Second marker' },
    ], undefined, launcherBounds)
    const markers = await screen.findAllByRole<HTMLButtonElement>('button', { name: '1 comment' })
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

    for (const [index, message] of [first.message, 'First marker', 'Second marker'].entries()) {
      fireEvent.click(markers[index])
      const reader = screen.getByRole('dialog', { name: 'Comments' })
      expect(within(reader).getByRole('listitem').textContent).toBe(message)
      fireEvent.click(within(reader).getByRole('button', { name: 'Close comments' }))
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
    const marker = await screen.findByRole('button', { name: '1 comment' })
    query.mockClear()
    fireEvent.click(marker)
    await act(async () => { await new Promise(requestAnimationFrame) })
    expect(query.mock.calls.filter(([selector]) => selector === '[data-feedback-id]')).toHaveLength(0)

    target.remove()
    await waitFor(() => expect(screen.queryByRole('button', { name: '1 comment' })).toBeNull())

    mountTarget()
    await screen.findByRole('button', { name: '1 comment' })
    const duplicate = mountTarget().target
    await waitFor(() => expect(screen.queryByRole('button', { name: '1 comment' })).toBeNull())

    duplicate.remove()
    await screen.findByRole('button', { name: '1 comment' })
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
    const marker = await screen.findByRole('button', { name: '1 comment' })
    expect(marker.style.top).toBe('80px')

    bounds.mockReturnValue(new DOMRect(60, 24, 80, 35))
    fireEvent.scroll(clip)
    await waitFor(() => expect(marker.style.top).toBe('24px'))

    bounds.mockReturnValue(new DOMRect(60, 150, 80, 35))
    fireEvent.scroll(clip)
    await waitFor(() => expect(screen.queryByRole('button', { name: '1 comment' })).toBeNull())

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
