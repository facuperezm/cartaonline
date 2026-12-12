export type PriceChange = { id: string; before: number; after: number }

type PricedItem = { id: string; name: string; category: string; price: number }

export function previewPrices(
  products: PricedItem[],
  category: string,
  percent: number,
  step: number,
) {
  if (
    !Number.isInteger(percent) ||
    percent < -99 ||
    percent > 999 ||
    ![1, 10, 50, 100, 500].includes(step)
  ) {
    return null
  }

  const changes: (PriceChange & { name: string })[] = []
  for (const product of products) {
    if (category && product.category !== category) {
      continue
    }
    const before = product.price
    // Integer scaling keeps half-way prices exact, even for percentages like 15%.
    const rounded = Math.round((before * (100 + percent)) / (100 * step)) * step
    // A small increase should never reduce a price, or vice versa.
    if (percent === 0 || (rounded - before) * percent <= 0) {
      continue
    }
    if (rounded < 1 || rounded > 2_147_483_647) {
      return null
    }
    changes.push({ id: product.id, name: product.name, before, after: rounded })
  }
  return changes
}

export function reversePrices(changes: PriceChange[]) {
  return changes.map(({ id, before, after }) => ({
    id,
    before: after,
    after: before,
  }))
}
