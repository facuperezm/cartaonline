import { z } from 'zod'
import { productSchema } from './product'

export const menuTypes = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]
export function validMenuFile(file: File) {
  return (
    file.size > 0 && file.size <= 1_800_000 && menuTypes.includes(file.type)
  )
}

export const draftSchema = z
  .array(
    productSchema.pick({
      name: true,
      price: true,
      category: true,
      description: true,
    }),
  )
  .min(1)
