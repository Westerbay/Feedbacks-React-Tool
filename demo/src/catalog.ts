import table from './media/atelier-table.webp'
import hem from './media/atelier-ourlet.webp'
import natural from './linen.webp'

export const fabrics = {
  tomate: { label: 'Tomate', image: table, detail: hem, alt: 'Deux sets rouge tomate, une poire et une assiette sur une table bleue' },
  naturel: { label: 'Naturel', image: natural, detail: natural, alt: 'Lin naturel au tissage beige et aux bords ourlés' },
} as const
export type Fabric = keyof typeof fabrics

export const itemPrice = 36
const euro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })
export const price = (amount: number) => euro.format(amount)
