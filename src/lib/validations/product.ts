import { z } from 'zod'

export const priceSchema = z.number().int().min(0).max(2_147_483_647)
export const productSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000),
  category: z.string().trim().min(1).max(60),
  price: priceSchema,
  dietary: z.string().trim().max(180).nullish(),
  photoUrl: z
    .url({ protocol: /^https$/ })
    .max(2048)
    .nullish(),
  position: z.number().int().min(0).max(99_999).optional(),
})
export const aiMenuExtractionSchema = z.object({
  products: z.array(
    z.object({
      name: z.string(),
      description: z.string(),
      price: z.number(),
      category: z.string(),
    }),
  ),
})
