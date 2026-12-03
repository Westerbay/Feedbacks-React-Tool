import type { FeedbackDraft, FeedbackTarget } from '../contracts.js'

export interface TargetSelection {
  element: Element
  target: FeedbackTarget
  bounds: FeedbackDraft['bounds']
}

const feedbackAttribute = 'data-feedback-id'
export const privateContent = [
  '[data-feedback-redact]',
  'input:not([type="button"], [type="submit"], [type="reset"])',
  'textarea', 'select', '[contenteditable]:not([contenteditable="false"])',
].join(', ')

const interactiveSelector = [
  'a[href]', 'area[href]', 'button', 'input:not([type="hidden"])', 'select',
  'textarea', 'summary', 'audio[controls]', 'video[controls]',
  '[contenteditable=""]', '[contenteditable="true"]', '[contenteditable="plaintext-only"]',
  '[role~="button"]', '[role~="link"]', '[role~="checkbox"]',
  '[role~="radio"]', '[role~="switch"]', '[role~="tab"]', '[role~="menuitem"]',
  '[role~="menuitemcheckbox"]', '[role~="menuitemradio"]', '[role~="combobox"]',
  '[role~="listbox"]', '[role~="option"]', '[role~="slider"]', '[role~="spinbutton"]',
  '[role~="textbox"]', '[role~="searchbox"]', '[role~="treeitem"]',
].join(',')

function findUnique(
  document: Document,
  attribute: typeof feedbackAttribute | 'id',
  value: string,
  widgetRoot?: Element | null,
): Element | null {
  if (typeof value !== 'string' || !value || (attribute === feedbackAttribute && !value.trim())) return null

  let match: Element | null = null
  for (const element of document.querySelectorAll(`[${attribute}]`)) {
    if (element.getAttribute(attribute) !== value || widgetRoot?.contains(element)) continue
    if (match) return null
    match = element
  }
  return match && document.body?.contains(match) ? match : null
}

export function normalizeTarget(element: Element, widgetRoot?: Element | null): Element | null {
  const document = element.ownerDocument
  const body = document.body
  if (!body?.contains(element) || widgetRoot?.contains(element)) return null

  const boundary = element.closest(`[data-feedback-capture], ${privateContent}`)
  let control: Element | null = null
  for (let current: Element | null = element; current; current = current.parentElement) {
    const key = current.getAttribute(feedbackAttribute)
    if (key && findUnique(document, feedbackAttribute, key, widgetRoot) === current) return current
    // Sections targeted by skip links often use tabindex="-1" for programmatic focus.
    const tabIndex = Number.parseInt(current.getAttribute('tabindex') ?? '', 10)
    if (!control && (tabIndex >= 0 || current.matches(interactiveSelector))) control = current
    // A scrollable table wrapper can be focusable. The cell and its nested controls are separate targets.
    if (current.matches('th, td')) return control ?? current
    if (current === boundary || current === body) break
  }
  return control ?? element
}

// The caller supplies the normalized element used for the selection outline.
export function captureTarget(element: Element, widgetRoot?: Element | null): FeedbackTarget | null {
  const document = element.ownerDocument
  const body = document.body
  if (!body?.contains(element) || widgetRoot?.contains(element)) return null

  const key = element.getAttribute(feedbackAttribute)
  if (key && findUnique(document, feedbackAttribute, key, widgetRoot) === element) {
    return { kind: 'feedback-id', value: key }
  }
  if (element.id && findUnique(document, 'id', element.id, widgetRoot) === element) {
    return { kind: 'dom-id', value: element.id }
  }

  const steps: { tag: string; index: number }[] = []
  for (let current = element; current !== body;) {
    const tag = current.localName
    let index = 1
    for (let sibling = current.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
      if (sibling.localName === tag && sibling !== widgetRoot) index++
    }
    steps.push({ tag, index })

    const parent = current.parentElement
    if (!parent) return null
    current = parent
  }
  return { kind: 'path', steps: steps.reverse() }
}

export function resolveTarget(
  document: Document,
  target: FeedbackTarget,
  widgetRoot?: Element | null,
): Element | null {
  if (!target) return null
  switch (target.kind) {
    case 'feedback-id':
      return findUnique(document, feedbackAttribute, target.value, widgetRoot)
    case 'dom-id':
      return findUnique(document, 'id', target.value, widgetRoot)
    case 'path': {
      let current: Element | null = document.body
      if (!current || widgetRoot?.contains(current) || !Array.isArray(target.steps)) return null

      for (const step of target.steps) {
        if (!step || typeof step.tag !== 'string' || !step.tag || !Number.isSafeInteger(step.index) || step.index < 1) {
          return null
        }

        let rank = 0
        let child: Element | null = current.firstElementChild
        while (child) {
          if (child.localName === step.tag && child !== widgetRoot && ++rank === step.index) break
          child = child.nextElementSibling
        }
        if (!child) return null
        current = child
      }
      return current
    }
    default:
      return null
  }
}

export function captureBounds(element: Element): FeedbackDraft['bounds'] {
  const { x, y, width, height } = element.getBoundingClientRect()
  return { x, y, width, height }
}

export function captureSelection(element: Element, widgetRoot: Element): TargetSelection | null {
  const target = captureTarget(element, widgetRoot)
  return target && { element, target, bounds: captureBounds(element) }
}
