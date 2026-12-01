import table from './media/atelier-table.webp'
import hem from './media/atelier-ourlet.webp'
import texture from './linen.webp'

export const images = {
  table: { label: 'Table', image: table, detail: hem, alt: 'Une poire, une assiette et un verre sur une table', detailAlt: 'Détail de la couture du set de table' },
  texture: { label: 'Texture', image: texture, detail: texture, alt: 'Plis dans une pièce de lin', detailAlt: 'Gros plan du tissage du lin' },
} as const
export type ImageKey = keyof typeof images
