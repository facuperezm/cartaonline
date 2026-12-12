export const PLANS = [
  {
    planType: 'BASIC',
    name: 'Gratis',
    slug: 'gratis',
    description: 'Para empezar',
    priceArs: 0,
    storeLimit: 1,
    productLimit: 15,
    features: ['1 local', 'Hasta 15 productos', 'URL pública con código QR'],
  },
  {
    planType: 'PRO',
    name: 'Pro',
    slug: 'pro',
    description: 'Para negocios en crecimiento',
    priceArs: 29_900,
    storeLimit: 1,
    productLimit: null,
    features: [
      '1 local',
      'Productos ilimitados',
      '3 lecturas de carta con IA por mes',
      'URL pública con código QR',
      'Ajustes de precios por categoría',
      'Horarios por sección',
      'Carta sin marca de Carta Online',
    ],
  },
] as const

export const LEGACY_PRO = {
  ...PLANS[1],
  priceArs: 15_000,
  storeLimit: 3,
  features: ['Hasta 3 locales', ...PLANS[1].features.slice(1)],
} as const

export type Plan = (typeof PLANS)[number] | typeof LEGACY_PRO

export function proTerms(annual: boolean) {
  return {
    frequency: annual ? 12 : 1,
    frequency_type: 'months' as const,
    transaction_amount: PLANS[1].priceArs * (annual ? 10 : 1),
    currency_id: 'ARS',
  }
}

export const PAYABLE_PLAN_TYPES = ['PRO'] as const
export type PayablePlanType = (typeof PAYABLE_PLAN_TYPES)[number]

export const setupPriceArs = 49_900

export const ENTERPRISE_CARD = {
  name: 'Negocios',
  description: 'Para grandes empresas',
  features: ['Varios locales', 'Consultá por una propuesta para tu equipo'],
  contactUrl: 'mailto:hola@cartaonline.app',
} as const
