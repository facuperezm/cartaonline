import type { z } from 'zod'
import { draftSchema } from './validations/import-menu'
import { storeSchema, updateStoreSchema } from './validations/store'

export const starterKey = 'carta:primer-menu'
export const starterSchema = storeSchema.extend({
  theme: updateStoreSchema.shape.theme.unwrap(),
  products: draftSchema.max(30),
})
export type Starter = z.infer<typeof starterSchema>

const currencyPrefix = /^\$\s*/
const separator = /[;\t]/
const pesoAmount = /^(?:\d+|\d{1,3}(?:\.\d{3})+)$/

export function parseMenuText(text: string) {
  const products: Starter['products'] = []
  for (const [index, line] of text.split('\n').entries()) {
    if (!line.trim()) {
      continue
    }
    if (products.length >= 30) {
      return {
        error:
          'La vista previa admite hasta 30 platos. Ingresá para importar una carta más larga.',
      }
    }
    const [category, name, amount, ...other] = line
      .split(separator)
      .map((s) => s.trim())
    const price = amount?.replace(currencyPrefix, '')
    if (
      !(category && name && price) ||
      other.length ||
      !pesoAmount.test(price)
    ) {
      return {
        error: `Revisá la línea ${index + 1}. Usá sección, nombre y precio en pesos enteros, separados por punto y coma o tabulación.`,
      }
    }
    products.push({
      category,
      name,
      price: Number(price.replaceAll('.', '')),
      description: '',
    })
  }
  return { products }
}
