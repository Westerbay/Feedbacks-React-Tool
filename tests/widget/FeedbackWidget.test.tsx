import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, expect, it, vi } from 'vitest'
import { FeedbackWidget } from '../../src/index.js'
import type { Feedback, FeedbackDraft, FeedbackWidgetProps } from '../../src/index.js'

const openMode = 'Ouvrir le mode feedback'
const exitMode = 'Quitter le mode feedback'
const formName = 'Ajouter un commentaire'
const pageKey = '/commande'
const target = { kind: 'feedback-id', value: 'checkout.pay' } as const
const bounds = { x: 24, y: 47, width: 100, height: 33 }

function setup(props: Partial<FeedbackWidgetProps> = {}) {
  const onHostClick = vi.fn()
  const onSubmit = vi.fn<(draft: FeedbackDraft) => void | Promise<void>>()
  const initialProps = { enabled: true, feedbacks: [], pageKey, onSubmit, ...props }

  function host(widgetProps: FeedbackWidgetProps) {
    return (
      <StrictMode>
        <section onClick={onHostClick}>
          <button type="button" data-feedback-id={target.value}>Payer</button>
          <FeedbackWidget {...widgetProps} />
        </section>
      </StrictMode>
    )
  }

  const view = render(host(initialProps))
  const payButton = screen.getByRole('button', { name: 'Payer' })
  vi.spyOn(payButton, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(bounds.x, bounds.y, bounds.width, bounds.height),
  )

  return {
    ...view,
    onHostClick,
    onSubmit,
    payButton,
    update: (nextProps: Partial<FeedbackWidgetProps>) => {
      view.rerender(host({ ...initialProps, ...nextProps }))
    },
  }
}

function enterMode() {
  fireEvent.click(screen.getByRole('button', { name: openMode }))
  return screen.getByRole('group', { name: /Sélectionner un élément/ })
}

function compose(surface: HTMLElement, message: string) {
  fireEvent.keyDown(surface, { key: 'ArrowDown' })
  fireEvent.keyDown(surface, { key: 'Enter' })
  const form = screen.getByRole('form', { name: formName })
  const field = within(form).getByRole<HTMLTextAreaElement>('textbox', { name: formName })
  fireEvent.change(field, { target: { value: message } })
  return { form, field }
}

afterEach(cleanup)

it('hydrates without a mismatch and mounts its controls outside the host container', () => {
  const host = (
    <main>
      <h1>Commande</h1>
      <FeedbackWidget enabled feedbacks={[]} onSubmit={vi.fn()} />
    </main>
  )
  const container = document.createElement('div')
  document.body.append(container)
  container.innerHTML = renderToString(host)
  expect(container.childElementCount).toBe(1)
  expect(container.querySelector('button')).toBeNull()

  const onRecoverableError = vi.fn()
  render(host, { container, hydrate: true, onRecoverableError })

  const bubble = screen.getByRole('button', { name: openMode })
  expect(document.body.contains(bubble)).toBe(true)
  expect(container.contains(bubble)).toBe(false)
  expect(onRecoverableError).not.toHaveBeenCalled()
})

it('isolates inspector clicks from React ancestors and restores focus when leaving selection', () => {
  const widget = setup()
  const bubble = screen.getByRole('button', { name: openMode })
  const surface = enterMode()
  expect(document.activeElement).toBe(surface)

  expect(fireEvent.click(surface)).toBe(false)
  expect(widget.onHostClick).not.toHaveBeenCalled()
  expect(widget.onSubmit).not.toHaveBeenCalled()

  fireEvent.keyDown(surface, { key: 'Escape' })
  expect(screen.queryByRole('group', { name: /Sélectionner un élément/ })).toBeNull()
  expect(document.activeElement).toBe(bubble)
  fireEvent.click(widget.payButton)
  expect(widget.onHostClick).toHaveBeenCalledOnce()
})

it('returns focus to the active launcher when cancelling the composer', () => {
  const widget = setup()
  const { form } = compose(enterMode(), 'Brouillon abandonné')
  fireEvent.click(within(form).getByRole('button', { name: 'Annuler' }))

  expect(screen.queryByRole('form', { name: formName })).toBeNull()
  expect(document.activeElement).toBe(screen.getByRole('button', { name: exitMode }))
  expect(widget.onSubmit).not.toHaveBeenCalled()
})

it('cleans up active subscriptions on disable and unmount under StrictMode', async () => {
  const existing: Feedback = { id: 'present', pageKey, target, message: 'Commentaire existant' }
  const addListener = vi.spyOn(window, 'addEventListener')
  const removeListener = vi.spyOn(window, 'removeEventListener')
  const observe = vi.spyOn(MutationObserver.prototype, 'observe')
  const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect')
  const widget = setup({ enabled: false, feedbacks: [existing] })
  expect(screen.queryByRole('button', { name: openMode })).toBeNull()
  expect(addListener.mock.calls.some(([type]) => type === 'scroll')).toBe(false)
  expect(observe).not.toHaveBeenCalled()

  for (const close of ['disable', 'unmount']) {
    addListener.mockClear()
    removeListener.mockClear()
    disconnect.mockClear()
    widget.update({ enabled: true })
    enterMode()
    await screen.findByRole('button', { name: '1 commentaire' })
    const scrollListeners = addListener.mock.calls.filter(([type]) => type === 'scroll')
    expect(scrollListeners.length).toBeGreaterThan(0)

    if (close === 'disable') {
      widget.update({ enabled: false })
      widget.onHostClick.mockClear()
      fireEvent.click(widget.payButton)
      expect(widget.onHostClick).toHaveBeenCalledOnce()
    } else {
      widget.unmount()
    }

    for (const listener of scrollListeners) {
      expect(removeListener).toHaveBeenCalledWith(...listener)
    }
    expect(disconnect).toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: exitMode })).toBeNull()
    expect(screen.queryByRole('button', { name: openMode })).toBeNull()
    expect(screen.queryByRole('button', { name: '1 commentaire' })).toBeNull()
  }
})

it.each([
  ['page change', { pageKey: '/livraison' }, { pageKey: '/livraison' }],
  ['disable', { enabled: false }, { enabled: true }],
] satisfies [string, Partial<FeedbackWidgetProps>, Partial<FeedbackWidgetProps>][])(
  'keeps the new draft intact when an earlier submission settles after %s',
  async (_reason, interrupt, nextProps) => {
    const widget = setup()
    let complete!: () => void
    const pending = new Promise<void>((resolve) => { complete = resolve })
    widget.onSubmit.mockReturnValueOnce(pending)

    const { form } = compose(enterMode(), 'Ancien commentaire')
    fireEvent.submit(form)
    expect(widget.onSubmit).toHaveBeenCalledExactlyOnceWith({
      pageKey, target, bounds, message: 'Ancien commentaire',
    })

    widget.update(interrupt)
    expect(screen.queryByRole('form', { name: formName })).toBeNull()
    widget.update(nextProps)
    const { field } = compose(enterMode(), 'Nouveau commentaire')

    await act(async () => { complete() })

    expect(screen.getByRole('form', { name: formName }).contains(field)).toBe(true)
    expect(field.value).toBe('Nouveau commentaire')
    expect(widget.onSubmit).toHaveBeenCalledOnce()
  },
)

it('shows a submitted comment only after the host updates feedbacks', async () => {
  const widget = setup()
  const message = 'Libellé du bouton à préciser'
  const { form } = compose(enterMode(), `  ${message}  `)

  await act(async () => { fireEvent.submit(form) })
  expect(widget.onSubmit).toHaveBeenCalledExactlyOnceWith({ pageKey, target, bounds, message })
  expect(screen.queryByRole('form', { name: formName })).toBeNull()
  expect(document.activeElement).toBe(screen.getByRole('button', { name: exitMode }))
  expect(screen.queryByText('Commentaire envoyé.')).toBeNull()
  expect(screen.queryByRole('button', { name: '1 commentaire' })).toBeNull()

  widget.update({ feedbacks: [{ id: 'submitted', pageKey, target, message }] })
  fireEvent.click(await screen.findByRole('button', { name: '1 commentaire' }))
  const reader = screen.getByRole('dialog', { name: 'Commentaires' })
  expect(within(reader).getByRole('listitem').textContent).toBe(message)

  widget.update({ feedbacks: [] })
  expect(screen.queryByRole('dialog', { name: 'Commentaires' })).toBeNull()
  expect(screen.queryByRole('button', { name: '1 commentaire' })).toBeNull()
})
