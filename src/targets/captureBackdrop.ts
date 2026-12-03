import { recordFixedBackground, type FixedBackgrounds } from './fixedBackgrounds.js'
import { captureBounds } from './index.js'

const backgroundProperties = [
  'background-color', 'background-image', 'background-position', 'background-size',
  'background-repeat', 'background-origin', 'background-clip', 'background-blend-mode',
  'background-attachment', 'border-radius', 'border-width', 'padding',
]

export function createCaptureBackdrop(scope: HTMLElement, area: ReturnType<typeof captureBounds>, markedOnly: boolean) {
  const doc = scope.ownerDocument
  const backdrop = doc.createElement('div')
  backdrop.style.cssText = 'position:absolute;inset:0;overflow:hidden;z-index:-1'
  const fixedBoxes: FixedBackgrounds = new Map()

  for (let parent = scope.parentElement; parent; parent = parent.parentElement) {
    const css = getComputedStyle(parent)
    if (css.backgroundImage === 'none' && css.backgroundColor === 'rgba(0, 0, 0, 0)') continue

    const { x, y, width, height } = captureBounds(parent)
    const layer = doc.createElement('div')
    Object.assign(layer.style, {
      position: 'absolute', boxSizing: 'border-box', borderStyle: 'solid', borderColor: 'transparent',
      left: `${x - area.x}px`, top: `${y - area.y}px`, width: `${width}px`, height: `${height}px`,
    })
    for (const property of backgroundProperties) {
      // In marked-only mode the surrounding page may use private background images.
      if (markedOnly && property === 'background-image') continue
      layer.style.setProperty(property, css.getPropertyValue(property))
    }
    if (!markedOnly && css.backgroundAttachment.includes('fixed')) recordFixedBackground(fixedBoxes, layer, parent)
    backdrop.prepend(layer)
  }
  return { backdrop, fixedBoxes }
}
