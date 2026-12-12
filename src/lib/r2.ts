import { AwsClient } from 'aws4fetch'
import sharp from 'sharp'
import { createHash } from 'node:crypto'
import { type ImageKind, maxBytes } from './menu-image'

export function storage() {
  const {
    R2_ACCESS_KEY_ID: accessKeyId,
    R2_SECRET_ACCESS_KEY: secretAccessKey,
    R2_BUCKET: bucket,
    R2_STAGING_BUCKET: staging,
    R2_ACCOUNT_ID: account,
    R2_PUBLIC_URL: origin,
  } = process.env
  if (
    !accessKeyId ||
    !secretAccessKey ||
    !bucket ||
    !staging ||
    bucket === staging ||
    !account ||
    !origin ||
    !URL.canParse(origin)
  )
    return null
  const publicUrl = new URL(origin)
  if (
    publicUrl.protocol !== 'https:' ||
    publicUrl.username ||
    publicUrl.password ||
    publicUrl.pathname !== '/' ||
    publicUrl.search ||
    publicUrl.hash
  )
    return null
  const client = new AwsClient({
    accessKeyId,
    secretAccessKey,
    region: 'auto',
    service: 's3',
    retries: 1,
  })
  const endpoint = `https://${account}.r2.cloudflarestorage.com`
  async function write(data: Buffer, key: string, verify: boolean) {
    const put = await client.fetch(`${endpoint}/${bucket}/${key}`, {
      method: 'PUT',
      headers: {
        'content-type': 'image/webp',
        'cache-control': 'public, max-age=31536000, immutable',
      },
      body: new Uint8Array(data),
    })
    if (!put.ok) throw new Error('R2 write failed')
    const url = new URL(key, publicUrl).href
    if (verify && !(await readImage(url)).equals(data))
      throw new Error('R2 verification failed')
    return { key, url }
  }

  async function save(
    bytes: Buffer,
    kind: ImageKind,
    storeId: string,
    verify: boolean,
  ) {
    const data = await makeWebp(bytes, kind)
    if (!data) return null
    const digest = createHash('sha256').update(data)
    const prefix = `menus/${storeId}/${kind}`
    if (kind !== 'product')
      return write(data, `${prefix}/${digest.digest('hex')}.webp`, verify)

    // Encode from the original once per size. Hash the entire set so immutable
    // URLs stay accurate even if only a thumbnail changes with a new encoder.
    const thumb = await makeWebp(bytes, kind, 96)
    const menu = await makeWebp(bytes, kind, 320)
    if (!thumb || !menu) return null
    const hash = digest.update(thumb).update(menu).digest('hex')
    const folder = `${prefix}/v1/${hash}`
    await write(thumb, `${folder}/96.webp`, verify)
    await write(menu, `${folder}/320.webp`, verify)
    return write(data, `${folder}/640.webp`, verify)
  }
  return {
    async copyLegacy(source: string, kind: ImageKind, storeId: string) {
      if (!legacyImage(source) || !/^[a-zA-Z0-9_-]{1,120}$/.test(storeId))
        throw new Error('Invalid source')
      const bytes = await readImage(source)
      const uploaded = await save(bytes, kind, storeId, true)
      if (!uploaded) throw new Error('Invalid image')
      return uploaded
    },
    async sign(path: string, type: string, size: number) {
      const request = await client.sign(
        `${endpoint}/${staging}/${path}?X-Amz-Expires=90`,
        {
          method: 'PUT',
          headers: { 'content-type': type, 'content-length': String(size) },
          aws: { signQuery: true, allHeaders: true },
        },
      )
      return request.url
    },
    async publish(path: string, kind: ImageKind, storeId: string) {
      const raw = await client.fetch(`${endpoint}/${staging}/${path}`)
      if (
        !raw.ok ||
        !raw.headers.has('content-length') ||
        Number(raw.headers.get('content-length')) > maxBytes
      ) {
        await raw.body?.cancel()
        return null
      }
      return save(Buffer.from(await raw.arrayBuffer()), kind, storeId, false)
    },
  }
}

// Private originals expire via bucket lifecycle. Public images contain no EXIF.
export async function makeWebp(
  bytes: Buffer,
  kind: ImageKind,
  size?: 96 | 320,
) {
  if (!bytes.length || bytes.length > maxBytes) return null
  const signature = bytes.toString('hex', 0, 12)
  if (!/^(ffd8ff|89504e470d0a1a0a|52494646.{8}57454250)/.test(signature))
    return null
  const edge = { banner: 1280, logo: 256, product: size ?? 640 }[kind]
  const input = sharp(bytes, { limitInputPixels: 32_000_000 })
  // A single-frame conversion would silently discard the rest of an animation.
  const metadata = await input.metadata().catch(() => null)
  if (!metadata || (metadata.pages ?? 1) !== 1) return null
  return input
    .rotate()
    .resize(edge, edge, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer()
    .catch(() => null)
}

export function legacyImage(value: string) {
  if (!URL.canParse(value)) return false
  const url = new URL(value)
  return (
    !url.username &&
    !url.password &&
    (url.origin === 'https://uploadthing-prod.s3.us-west-2.amazonaws.com' ||
      url.origin === 'https://utfs.io')
  )
}

async function readImage(url: string) {
  const response = await fetch(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
    headers: { 'Accept-Encoding': 'identity' },
  })
  const length = Number(response.headers.get('content-length'))
  if (
    response.status !== 200 ||
    length <= 0 ||
    length > maxBytes ||
    !Number.isInteger(length) ||
    response.headers.has('content-encoding')
  ) {
    await response.body?.cancel()
    throw new Error('Image unavailable or exceeds limit')
  }
  const bytes = Buffer.from(await response.arrayBuffer())
  if (bytes.length !== length) throw new Error('Incomplete image')
  return bytes
}
