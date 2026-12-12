import { and, isNull, eq } from 'drizzle-orm'
import { stores } from '@/lib/schema'
/* eslint-disable @next/next/no-img-element */

import { permanentRedirect } from 'next/navigation'
import { ImageResponse } from 'next/og'

import { db } from '@/lib/db'
import { getSiteUrl } from '@/lib/site-url'

export const size = {
  width: 765,
  height: 300,
}

export const contentType = 'image/png'

const PROTOCOL_REGEX = /^https?:\/\//

function stripProtocol(url: string) {
  return url.replace(PROTOCOL_REGEX, '')
}

export default async function Image({
  params,
}: {
  params: Promise<{ city: string; id: string }>
}) {
  const { city, id } = await params
  const store = await db.query.stores.findFirst({
    where: and(
      eq(stores.id, id),
      eq(stores.status, 'ACTIVE'),
      isNull(stores.deletedAt),
    ),
    with: {
      banner: true,
    },
  })

  if (store && city !== store.citySlug) {
    permanentRedirect(`/stores/${store.citySlug}/${store.id}/opengraph-image`)
  }

  return new ImageResponse(
    <div
      style={{
        height: '100%',
        width: '100%',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {store?.banner ? (
        // biome-ignore lint/performance/noImgElement: ImageResponse doesn't support next/image
        <img
          alt="background"
          height={size.height}
          src={store.banner.url}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
          width={size.width}
        />
      ) : null}
      <div
        style={{
          position: 'absolute',
          width: '100%',
          height: '100%',
          backgroundImage:
            'linear-gradient(to top, rgba(0,0,0,1), transparent)',
        }}
      />
      <div
        style={{
          padding: 20,
          borderRadius: 10,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          color: 'white',
          textShadow: '2px 2px 4px rgba(0,0,0,0.5)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            width: '100%',
            marginBottom: 20,
          }}
        >
          <div
            style={{
              fontSize: '45px',
              textAlign: 'center',
              lineHeight: '40px',
              letterSpacing: 0,
              fontWeight: '900',
            }}
          >
            {store?.name ?? 'Tienda'}
          </div>
        </div>
      </div>
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          inset: 0,
          padding: '30px',
          lineHeight: '28px',
          textAlign: 'center',
          fontSize: 20,
          color: 'white',
        }}
      >
        {store
          ? `${stripProtocol(getSiteUrl())}/stores/${store.citySlug}/${store.id}`
          : stripProtocol(getSiteUrl())}
      </div>
    </div>,
    {
      ...size,
    },
  )
}
