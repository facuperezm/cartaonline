import { and, isNull, ne, max, eq } from 'drizzle-orm'
import { stores as locations } from '@/lib/schema'
import type { MetadataRoute } from 'next'
import { db } from '@/lib/db'
import { getSiteUrl } from '@/lib/site-url'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl()
  const active = and(
    isNull(locations.deletedAt),
    eq(locations.status, 'ACTIVE'),
  )
  const [stores, cityGroups] = await Promise.all([
    db.query.stores.findMany({
      where: active,
      columns: { citySlug: true, id: true, updatedAt: true },
    }),
    db
      .select({
        citySlug: locations.citySlug,
        updatedAt: max(locations.updatedAt),
      })
      .from(locations)
      .where(and(active, ne(locations.cityName, '')))
      .groupBy(locations.citySlug),
  ])

  return [
    {
      url: `${siteUrl}/`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${siteUrl}/demo`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.2,
    },
    {
      url: `${siteUrl}/crear`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    ...cityGroups.map((city) => ({
      url: `${siteUrl}/stores/${city.citySlug}`,
      lastModified: city.updatedAt ?? new Date(),
      changeFrequency: 'daily' as const,
      priority: 0.7,
    })),
    ...stores.map((store) => ({
      url: `${siteUrl}/stores/${store.citySlug}/${store.id}`,
      lastModified: store.updatedAt,
      changeFrequency: 'daily' as const,
      priority: 0.8,
    })),
  ]
}
