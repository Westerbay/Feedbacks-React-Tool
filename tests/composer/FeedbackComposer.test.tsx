import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FeedbackComposer } from '../../src/composer/FeedbackComposer.js'
import type { FeedbackDraft } from '../../src/contracts.js'

const selection = {
  pageKey: '/commande',
  target: { kind: 'feedback-id', value: 'payer' },
  bounds: { x: 24, y: 47, width: 100, height: 33 },
} satisfies Omit<FeedbackDraft, 'message'>

function openComposer(onSubmit = vi.fn<(draft: FeedbackDraft) => void | Promise<void>>()) {
  const onCancel = vi.fn()
  const onSuccess = vi.fn()
  const view = render(
    <StrictMode>
      <FeedbackComposer
        selection={selection}
        onSubmit={onSubmit}
        onCancel={onCancel}
        onSuccess={onSuccess}
      />
    </StrictMode>,
  )

  return {
    ...view,
    input: screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Ajouter un commentaire' }),
    form: screen.getByRole('form', { name: 'Ajouter un commentaire' }),
    onSubmit,
    onCancel,
    onSuccess,
  }
}

function deferSubmission() {
  let resolve!: () => void
  let reject!: (reason: Error) => void
  const promise = new Promise<void>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

afterEach(cleanup)

describe('FeedbackComposer', () => {
  it('focuses the labeled input, prevents whitespace submissions and cancels through Escape or Annuler', () => {
    const composer = openComposer()

    expect(document.activeElement).toBe(composer.input)
    fireEvent.change(composer.input, { target: { value: ' \n  ' } })
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Envoyer' }).disabled).toBe(true)
    fireEvent.submit(composer.form)
    fireEvent.keyDown(composer.input, { key: 'Enter' })
    expect(composer.onSubmit).not.toHaveBeenCalled()

    fireEvent.keyDown(composer.input, { key: 'Escape', keyCode: 229 })
    expect(composer.onCancel).not.toHaveBeenCalled()
    fireEvent.keyDown(composer.input, { key: 'Escape' })
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))
    expect(composer.onCancel).toHaveBeenCalledTimes(2)
  })

  it('sends the trimmed message and frozen selection once while the host is pending', async () => {
    const pending = deferSubmission()
    const composer = openComposer(vi.fn(() => pending.promise))
    fireEvent.change(composer.input, { target: { value: '  Manque un libellé \n' } })

    act(() => {
      fireEvent.keyDown(composer.input, { key: 'Enter', isComposing: true })
      expect(composer.onSubmit).not.toHaveBeenCalled()
      fireEvent.submit(composer.form)
      fireEvent.keyDown(composer.input, { key: 'Enter' })
    })
    expect(composer.onSubmit).toHaveBeenCalledExactlyOnceWith({
      ...selection,
      message: 'Manque un libellé',
    })
    expect(composer.input.readOnly).toBe(true)
    const sendButton = screen.getByRole('button', { name: 'Envoi en cours…' })
    expect(sendButton.getAttribute('aria-disabled')).toBe('true')
    fireEvent.keyDown(composer.input, { key: 'Escape' })
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))
    expect(composer.onCancel).not.toHaveBeenCalled()

    await act(async () => pending.resolve())
    expect(composer.onSuccess).toHaveBeenCalledTimes(1)
  })

  it.each(['exception', 'rejet'])('preserves the message and allows retry after %s', async (failure) => {
    const onSubmit = vi.fn<(draft: FeedbackDraft) => void | Promise<void>>().mockImplementationOnce(() => {
      const error = new Error('host failure')
      if (failure === 'exception') throw error
      return Promise.reject(error)
    })
    const composer = openComposer(onSubmit)
    const originalMessage = '  Un commentaire à conserver  '
    fireEvent.change(composer.input, { target: { value: originalMessage } })
    fireEvent.submit(composer.form)

    const error = await screen.findByRole('alert')
    expect(composer.input.getAttribute('aria-describedby')).toBe(error.id)
    expect(composer.input.value).toBe(originalMessage)
    expect(composer.input.readOnly).toBe(false)
    expect(composer.onSuccess).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }))
    await waitFor(() => expect(composer.onSuccess).toHaveBeenCalledTimes(1))
    expect(composer.onSubmit).toHaveBeenNthCalledWith(2, {
      ...selection,
      message: 'Un commentaire à conserver',
    })
  })

  it.each([true, false])('delivers a submitted draft after closing only if the page session remains mounted (%s)', async (samePage) => {
    const capture = deferSubmission()
    const png = new Blob(['image'], { type: 'image/png' })
    const session = render(<div />)
    const onSubmit = vi.fn()
    const form = render(<FeedbackComposer selection={selection} widgetRoot={session.container}
      screenshot={capture.promise.then(() => png)} onSubmit={onSubmit} onCancel={vi.fn()} onSuccess={vi.fn()} />)
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Le fond du bandeau' } })
    fireEvent.submit(screen.getByRole('form'))
    form.unmount()
    if (!samePage) session.container.remove()
    await act(async () => capture.resolve())
    if (samePage) expect(onSubmit).toHaveBeenCalledExactlyOnceWith({ ...selection, message: 'Le fond du bandeau' }, png)
    else expect(onSubmit).not.toHaveBeenCalled()
  })

  it.each(['résolution', 'rejet'])('ignores a late %s after unmount', async (result) => {
    const pending = deferSubmission()
    const previous = openComposer(vi.fn(() => pending.promise))
    fireEvent.change(previous.input, { target: { value: 'Ancien commentaire' } })
    fireEvent.submit(previous.form)
    previous.unmount()

    const current = openComposer()
    await act(async () => {
      if (result === 'résolution') pending.resolve()
      else pending.reject(new Error('late host failure'))
    })

    expect(previous.onSuccess).not.toHaveBeenCalled()
    expect(current.input.value).toBe('')
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
