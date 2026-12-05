import table from './media/table-setting.webp'
import hem from './media/placemat-stitching.webp'
import texture from './linen.webp'

export const images = {
  table: { label: 'Table', image: table, detail: hem, alt: 'A pear, a plate, and a glass on a table', detailAlt: 'Close-up of the placemat stitching' },
  texture: { label: 'Texture', image: texture, detail: texture, alt: 'Folds in a piece of linen', detailAlt: 'Close-up of the linen weave' },
} as const
export type ImageKey = keyof typeof images
