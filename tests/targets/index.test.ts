import { beforeEach, describe, expect, it, vi } from 'vitest'
import { captureBounds, captureTarget, normalizeTarget, resolveTarget } from '../../src/targets/index.js'

beforeEach(() => {
  document.body.replaceChildren()
})

describe('DOM selection', () => {
  it('keeps content inside a programmatically focused section individually selectable', () => {
    document.body.innerHTML = `
      <section tabindex="-1">
        <p>Viewer instructions</p>
        <button tabindex="-1"><span>Zoom</span></button>
        <div tabindex="0"><em>Custom control</em></div>
      </section>
    `
    const paragraph = document.querySelector('p')!
    expect(normalizeTarget(paragraph)).toBe(paragraph)
    expect(normalizeTarget(document.querySelector('span')!)).toBe(document.querySelector('button'))
    expect(normalizeTarget(document.querySelector('em')!)).toBe(document.querySelector('div'))
  })

  it('selects each cell and its controls inside a focusable scrolling region', () => {
    document.body.innerHTML = `
      <div tabindex="0"><table><thead><tr><th><span>Project</span></th></tr></thead>
      <tbody><tr><td><span>Example</span></td><td><a href="/detail"><b>Open</b></a></td></tr></tbody></table></div>
    `
    expect(normalizeTarget(document.querySelector('th span')!)).toBe(document.querySelector('th'))
    expect(normalizeTarget(document.querySelector('td span')!)).toBe(document.querySelector('td'))
    expect(normalizeTarget(document.querySelector('a b')!)).toBe(document.querySelector('a'))
  })

  it('keeps selection inside explicitly marked capture and redaction boundaries', () => {
    document.body.innerHTML = `
      <main data-feedback-id="preview">
        <section data-feedback-capture><button><b>Details</b></button></section>
        <div data-feedback-redact><span>Private note</span></div>
        <input value="Private input">
      </main>
    `
    expect(normalizeTarget(document.querySelector('b')!)).toBe(document.querySelector('button'))
    expect(normalizeTarget(document.querySelector('span')!)).toBe(document.querySelector('span'))
    expect(normalizeTarget(document.querySelector('input')!)).toBe(document.querySelector('input'))
  })

  it('uses the surrounding button for an SVG icon and captures its viewport rectangle', () => {
    document.body.innerHTML = '<button id="pay"><svg><path /></svg></button>'
    const button = document.querySelector('button')!
    const icon = document.querySelector('path')!
    const bounds = new DOMRect(-3.5, 18.25, 44, 32)
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(bounds)

    const selected = normalizeTarget(icon)!
    expect(selected).toBe(button)
    expect(captureTarget(selected)).toEqual({ kind: 'dom-id', value: 'pay' })
    bounds.x = 50
    const captured = captureBounds(selected)
    bounds.x = 90
    expect(JSON.parse(JSON.stringify(captured))).toEqual({ x: 50, y: 18.25, width: 44, height: 32 })
  })

  it('prefers the nearest unique marked ancestor even across an interactive element', () => {
    document.body.innerHTML = `
      <main data-feedback-id="outer">
        <article data-feedback-id="inner">
          <button data-feedback-id="duplicate"><span></span></button>
        </article>
        <div data-feedback-id="duplicate"></div>
      </main>
    `
    const selected = normalizeTarget(document.querySelector('span')!)!
    expect(selected).toBe(document.querySelector('article'))
    expect(captureTarget(selected)).toEqual({ kind: 'feedback-id', value: 'inner' })
  })

  it('falls back to a control with a unique DOM ID when its feedback key is duplicated', () => {
    document.body.innerHTML = `
      <div data-feedback-id="duplicate" id="submit" role="button"><span></span></div>
      <div data-feedback-id="duplicate"></div>
    `
    const selected = normalizeTarget(document.querySelector('span')!)!
    expect(selected).toBe(document.getElementById('submit'))
    expect(captureTarget(selected)).toEqual({ kind: 'dom-id', value: 'submit' })
  })

  it('excludes widget descendants, detached elements, and shadow internals', () => {
    const widget = document.createElement('div')
    const internal = widget.appendChild(document.createElement('button'))
    const host = document.createElement('div')
    const shadowChild = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('button'))
    document.body.append(widget, host)

    expect(normalizeTarget(internal, widget)).toBeNull()
    expect(captureTarget(internal, widget)).toBeNull()
    expect(normalizeTarget(shadowChild)).toBeNull()
    expect(normalizeTarget(document.createElement('button'))).toBeNull()
  })
})

describe('stored targets', () => {
  it('matches keys and DOM IDs with special characters literally', () => {
    const keyed = document.createElement('div')
    const identified = document.createElement('div')
    const value = 'a#"[]?:§\\z'
    keyed.setAttribute('data-feedback-id', value)
    identified.id = value
    document.body.append(keyed, identified)

    const key = { kind: 'feedback-id', value } as const
    const id = { kind: 'dom-id', value } as const
    expect(captureTarget(keyed)).toEqual(key)
    expect(captureTarget(identified)).toEqual(id)
    expect(resolveTarget(document, key)).toBe(keyed)
    expect(resolveTarget(document, id)).toBe(identified)
  })

  it('follows marked rows across reordering and remounts, hiding missing or duplicate keys', () => {
    document.body.innerHTML = '<ul><li data-feedback-id="item-a"></li><li data-feedback-id="item-b"></li></ul>'
    const first = document.querySelector('li')!
    const list = first.parentElement!
    const target = captureTarget(first)!
    list.append(first)
    expect(resolveTarget(document, target)).toBe(first)
    first.remove()
    expect(resolveTarget(document, target)).toBeNull()

    const replacement = document.createElement('li')
    replacement.setAttribute('data-feedback-id', 'item-a')
    list.prepend(replacement)
    expect(resolveTarget(document, target)).toBe(replacement)
    list.append(replacement.cloneNode())
    expect(resolveTarget(document, target)).toBeNull()
  })

  it('round-trips mixed HTML and SVG paths with one-based ranks among same-tag siblings', () => {
    document.body.innerHTML = `
      <aside></aside>
      <main><svg><linearGradient id="duplicate"></linearGradient></svg></main>
      <section></section>
      <main><svg><linearGradient id="duplicate"></linearGradient><path /><linearGradient id="duplicate"></linearGradient></svg></main>
    `
    const selected = document.querySelectorAll('linearGradient')[2]!
    const target = captureTarget(selected)!
    expect(target).toEqual({
      kind: 'path',
      steps: [{ tag: 'main', index: 2 }, { tag: 'svg', index: 1 }, { tag: 'linearGradient', index: 2 }],
    })
    expect(resolveTarget(document, target)).toBe(selected)
    expect(resolveTarget(document, { kind: 'dom-id', value: 'duplicate' })).toBeNull()
    expect(resolveTarget(document, { kind: 'path', steps: [] })).toBe(document.body)
  })

  it('ignores the widget when matching keys and counting interchangeable siblings', () => {
    document.body.innerHTML = '<div><span id="page"></span></div><div><span id="page" data-feedback-id="widget"></span></div><div><span></span></div>'
    const [first, widget, last] = Array.from(document.body.children)
    const target = captureTarget(last, widget)!
    expect(target).toEqual({ kind: 'path', steps: [{ tag: 'div', index: 2 }] })
    expect(resolveTarget(document, target, widget)).toBe(last)
    expect(resolveTarget(document, { kind: 'dom-id', value: 'page' }, widget)).toBe(first.firstElementChild)
    expect(resolveTarget(document, { kind: 'feedback-id', value: 'widget' }, widget)).toBeNull()
  })

  it('returns null for invalid or missing structural steps', () => {
    document.body.innerHTML = '<div></div>'
    expect(resolveTarget(document, { kind: 'path', steps: [{ tag: 'div', index: 0 }] })).toBeNull()
    expect(resolveTarget(document, { kind: 'path', steps: [{ tag: 'div', index: 2 }] })).toBeNull()
    expect(resolveTarget(document, { kind: 'path', steps: [{ tag: 'div:first-child', index: 1 }] })).toBeNull()
  })
})
