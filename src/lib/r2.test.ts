import { productImage } from './menu-image'
import sharp from 'sharp'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { makeWebp, storage } from './r2'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

beforeEach(() => {
  for (const name of [
    'ACCOUNT_ID',
    'ACCESS_KEY_ID',
    'SECRET_ACCESS_KEY',
    'BUCKET',
    'STAGING_BUCKET',
  ]) {
    vi.stubEnv('R2_' + name, 'test')
  }
  vi.stubEnv('R2_PUBLIC_URL', 'https://images.example.org')
  vi.stubEnv('R2_STAGING_BUCKET', 'private')
})

test('originals cannot be uploaded to a public bucket', () => {
  vi.stubEnv('R2_STAGING_BUCKET', 'test')
  expect(storage()).toBeNull()
})

test('only the private bucket accepts short-lived browser writes of a fixed size and type', async () => {
  const url = new URL(
    await storage()!.sign('store/banner/id', 'image/jpeg', 128),
  )
  expect(url.pathname).toBe('/private/store/banner/id')
  expect(url.searchParams.get('X-Amz-Expires')).toBe('90')
  expect(url.searchParams.get('X-Amz-SignedHeaders')).toBe(
    'content-length;content-type;host',
  )
})

test('a spoofed or truncated image cannot become public', async () => {
  for (const bytes of [
    Buffer.from('<svg/>'),
    Buffer.from('ffd8ff', 'hex'),
    Buffer.alloc(0),
  ]) {
    expect(await makeWebp(bytes, 'logo')).toBeNull()
  }
})

test.each([
  ['logo', 256],
  ['banner', 1280],
  ['product', 640],
] as const)('resize %s without leaking metadata', async (kind, width) => {
  const photo = await sharp({
    create: { width: 2400, height: 1200, channels: 3, background: 'white' },
  })
    .jpeg()
    .withMetadata()
    .toBuffer()
  const bytes = await makeWebp(photo, kind)
  const meta = await sharp(bytes!).metadata()
  expect(meta).toMatchObject({ width, height: width / 2, format: 'webp' })
  expect(meta.exif).toBeUndefined()
})

test('only optimized WebP reaches the public bucket and each store gets an immutable key', async () => {
  const source = await sharp({
    create: { width: 16, height: 16, channels: 3, background: 'black' },
  })
    .png()
    .toBuffer()
  const fetchImage = vi.fn(async (req: Request) => {
    if (req.method === 'GET')
      return new Response(new Uint8Array(source), {
        headers: { 'content-length': String(source.length) },
      })
    expect(req.method).toBe('PUT')
    expect(req.headers.get('content-type')).toBe('image/webp')
    expect(req.headers.get('authorization')).toContain('AWS4-HMAC-SHA256')
    const meta = await sharp(Buffer.from(await req.arrayBuffer())).metadata()
    expect(meta.format).toBe('webp')
    return new Response()
  })
  vi.stubGlobal('fetch', fetchImage)
  const r2 = storage()!
  const file = await r2.publish('teststore/logo/id', 'logo', 'teststore')
  expect(fetchImage).toHaveBeenCalledTimes(2)
  expect(file?.url).toMatch(
    /^https:\/\/images\.example\.org\/menus\/teststore\/logo\/[a-f0-9]{64}\.webp$/,
  )
  expect(fetchImage.mock.calls[1][0].url).toContain('/test/' + file!.key)
  expect(await r2.publish('teststore/logo/id', 'logo', 'teststore')).toEqual(
    file,
  )
})

test('a missing or oversized staging upload cannot be published', async () => {
  for (const length of [null, '5000000']) {
    const fetchImage = vi.fn(
      async () =>
        new Response(null, {
          headers: length ? { 'content-length': length } : {},
        }),
    )
    vi.stubGlobal('fetch', fetchImage)
    expect(
      await storage()!.publish('store/logo/id', 'logo', 'store'),
    ).toBeNull()
    expect(fetchImage).toHaveBeenCalledTimes(1)
  }
})

test('animated originals cannot be silently replaced by a still image', async () => {
  const frames = await sharp(Buffer.from([255, 0, 0, 0, 0, 255]), {
    raw: { width: 1, height: 2, channels: 3, pageHeight: 1 },
  })
    .webp()
    .toBuffer()
  expect((await sharp(frames).metadata()).pages).toBe(2)
  await expect(makeWebp(frames, 'product')).resolves.toBeNull()
})

test('legacy media rejects foreign origins before any request', async () => {
  const network = vi.fn()
  vi.stubGlobal('fetch', network)
  for (const source of [
    'http://utfs.io/a',
    'https://utfs.io.example.org/f/a',
    'https://utfs.io@localhost/a',
    'invalid',
  ]) {
    await expect(storage()!.copyLegacy(source, 'logo', 'test')).rejects.toThrow(
      'Invalid source',
    )
  }
  expect(network).not.toHaveBeenCalled()
})

test.each([true, false])(
  'public copy must match encoded bytes before switching URLs (intact %s)',
  async (intact) => {
    const source = await sharp({
      create: { width: 8, height: 8, channels: 3, background: 'white' },
    })
      .png()
      .toBuffer()
    let copy = Buffer.alloc(0)
    vi.stubGlobal(
      'fetch',
      async (req: Request | string, init?: RequestInit) => {
        if (typeof req !== 'string') {
          expect(req.method).toBe('PUT')
          copy = Buffer.from(await req.arrayBuffer())
          return new Response()
        }
        expect(init?.redirect).toBe('error')
        const data = req.includes('utfs.io') || !intact ? source : copy
        return new Response(new Uint8Array(data), {
          headers: { 'content-length': String(data.length) },
        })
      },
    )
    const result = storage()!.copyLegacy(
      'https://utfs.io/f/file',
      'logo',
      'test',
    )
    if (intact)
      await expect(result).resolves.toMatchObject({
        url: expect.stringContaining(
          'https://images.example.org/menus/test/logo/',
        ),
      })
    else await expect(result).rejects.toThrow('verification failed')
  },
)

test.each([
  'http://images.example.org',
  'https://',
  'https://images.example.org/unexpected',
  'https://user@images.example.org',
])('reject unsafe or ambiguous public origin %s before signing', (origin) => {
  vi.stubEnv('R2_PUBLIC_URL', origin)
  expect(storage()).toBeNull()
})

test('uploads and verified legacy copies share one immutable family of product sizes', async () => {
  const photo = await sharp({
    create: { width: 800, height: 400, channels: 3, background: 'black' },
  })
    .png()
    .toBuffer()
  const objects = new Map<string, Buffer>()
  const verified: string[] = []
  const imageResponse = (bytes: Buffer) =>
    new Response(new Uint8Array(bytes), {
      headers: { 'content-length': String(bytes.length) },
    })
  vi.stubGlobal('fetch', async (request: Request | string) => {
    if (typeof request === 'string') {
      if (request.includes('utfs.io')) return imageResponse(photo)
      verified.push(request)
      return imageResponse(objects.get(request)!)
    }
    if (request.method === 'GET') return imageResponse(photo)
    const key = new URL(request.url).pathname.replace('/test/', '/')
    const url = new URL(key, 'https://images.example.org').href
    objects.set(url, Buffer.from(await request.arrayBuffer()))
    return new Response()
  })

  const r2 = storage()!
  const file = await r2.publish('shop/product/id', 'product', 'shop')
  expect(objects.size).toBe(3)
  const variants = ([96, 320, 640] as const).map((width) =>
    productImage(file!.url, width),
  )
  expect([...objects.keys()]).toEqual(variants)
  for (const url of variants) {
    const meta = await sharp(objects.get(url)!).metadata()
    expect(url.endsWith('/' + meta.width + '.webp')).toBe(true)
  }
  expect(
    await r2.copyLegacy('https://utfs.io/f/photo', 'product', 'shop'),
  ).toEqual(file)
  expect(verified).toEqual(variants)
})

test.each([
  'https://utfs.io/f/photo',
  'https://img.example.org/menus/shop/product/' + 'a'.repeat(64) + '.webp',
  'https://example.org/640.webp',
  'https://example.org/menus/shop/product/v1/' +
    'b'.repeat(64) +
    '/640.webp?sig=1',
])('preserve unversioned or signed link %s', (url) => {
  expect(productImage(url, 96)).toBe(url)
})
