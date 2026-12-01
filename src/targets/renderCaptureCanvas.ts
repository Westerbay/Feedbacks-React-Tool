import { createContext, destroyContext, domToCanvas, type Options } from 'modern-screenshot'

export async function renderCaptureCanvas(element: HTMLElement, options: Options & { timeout: number }) {
  const context = await createContext(element, options)
  const doc = element.ownerDocument
  const frame = doc.createElement('iframe')
  context.sandbox = frame
  frame.tabIndex = -1
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;visibility:hidden;width:0;height:0;border:0'

  // The renderer omits styles that match its measurement document. In Firefox
  // the initial about:blank uses quirks-mode margins until the standards document loads.
  let timer: number | undefined
  try {
    await new Promise<void>((resolve, reject) => {
      timer = window.setTimeout(() => reject(new Error('Style measurement frame timed out')), options.timeout)
      frame.onload = () => resolve()
      frame.onerror = () => reject(new Error('Style measurement frame could not load'))
      frame.srcdoc = '<!doctype html><html><body></body></html>'
      doc.body.append(frame)
    })
    return await domToCanvas(context)
  } finally {
    window.clearTimeout(timer)
    destroyContext(context)
  }
}
