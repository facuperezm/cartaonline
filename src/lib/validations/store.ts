import * as z from 'zod'

export const storeSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, 'Ingresá al menos 3 caracteres.')
    .max(50, 'Usá hasta 50 caracteres.'),
})

export const updateStoreSchema = storeSchema.partial().extend({
  description: z.string().trim().max(600).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^(?:\+?[1-9]\d{7,14})?$/)
    .transform((value) => value.replace('+', ''))
    .optional(),
  theme: z
    .enum(['editorial', 'minimal', 'nocturno', 'cantina', 'clasico'])
    .optional(),
  mapboxId: z.string().min(1).optional(),
  sessionToken: z.string().min(1).optional(),
})
