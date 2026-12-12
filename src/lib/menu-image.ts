export const maxBytes = 4 * 1024 * 1024
export const imageTypes = ['image/jpeg', 'image/png', 'image/webp'] as const
export type ImageKind = 'banner' | 'logo' | 'product'

// Only versioned product URLs have siblings. Preserve old and signed URLs.
export function productImage(url: string, width: 96 | 320 | 640) {
  if (
    !/^https:\/\/[a-z0-9.-]+\/menus\/[a-zA-Z0-9_-]{1,120}\/product\/v1\/[a-f0-9]{64}\/640\.webp$/.test(
      url,
    )
  )
    return url
  return url.replace(/640\.webp$/, `${width}.webp`)
}
