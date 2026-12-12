import { expect, test, vi } from 'vitest'
import { uploadImage } from './image'

const { store, sign, publish } = vi.hoisted(() => ({
  store: vi.fn(),
  sign: vi.fn(),
  publish: vi.fn(),
}))
vi.mock('@/lib/db', () => ({ db: { query: { stores: { findFirst: store } } } }))
vi.mock('@/lib/session', () => ({ auth: async () => ({ userId: 'owner' }) }))
vi.mock('@/lib/r2', () => ({ storage: () => ({ sign, publish }) }))

const info = { storeId: 'my-store', kind: 'logo', size: 80, type: 'image/png' }
test('losing store access after signing prevents publication', async () => {
  store
    .mockResolvedValueOnce({ citySlug: 'cordoba' })
    .mockResolvedValueOnce(undefined)
  sign.mockResolvedValueOnce('https://signed.example.org/')
  const signed = await uploadImage(info)
  if (!('id' in signed)) throw new Error('Expected a signed upload')
  expect(sign).toHaveBeenCalledWith(
    `my-store/logo/${signed.id}`,
    info.type,
    info.size,
  )
  expect(await uploadImage({ ...info, id: signed.id })).toHaveProperty('error')
  expect(publish).not.toHaveBeenCalled()
})
test('invalid store paths, unsupported types and excess bytes fail before authorization', async () => {
  store.mockClear()
  for (const invalid of [
    { storeId: '../store' },
    { size: 0 },
    { size: 4194305 },
    { id: 'invalid' },
    { type: 'image/svg+xml' },
  ]) {
    expect(await uploadImage({ ...info, ...invalid })).toHaveProperty('error')
  }
  expect(store).not.toHaveBeenCalled()
})
