import { expect, test } from '@playwright/test'

for (const width of [320, 1440]) {
  test(
    'pricing, demo and a printed QR work at ' + width + 'px',
    async ({ page }) => {
      await page.setViewportSize({ width, height: 880 })
      const errors: string[] = []
      page.on('pageerror', (error) => errors.push(error.message))
      const fits = async () => {
        await page.evaluate(() => document.fonts.ready)
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width)
      }
      await page.goto('/')
      await expect(page.locator('#planes')).toContainText('29.900')
      await expect(page.locator('#planes')).toContainText('299.000')
      await expect(page.locator('#planes')).not.toContainText('15.000')
      await fits()
      await page.goto('/demo')
      const search = page.getByRole('searchbox')
      await search.fill('toston')
      await expect(
        page.getByText('Tostón de palta', { exact: true }),
      ).toBeVisible()
      await expect(page.getByText('Medialuna', { exact: true })).toHaveCount(0)
      await search.fill('')
      await page.getByRole('combobox').selectOption('nocturno')
      await expect(page.getByText('Medialuna', { exact: true })).toBeVisible()
      await fits()
      await page.goto('/stores/otra/casa')
      await expect(page).toHaveURL(/stores\/cordoba\/casa$/)
      await expect(
        page.getByRole('heading', { name: 'Empanadas' }),
      ).toBeVisible()
      await fits()
      await page.goto('/stores/cordoba')
      await expect(page.getByText('Casa Córdoba').first()).toBeVisible()
      await fits()
      expect(errors).toEqual([])
    },
  )
}
test('a spreadsheet draft keeps its preview when leaving for signup', async ({
  page,
}) => {
  await page.goto('/crear')
  await page.getByPlaceholder('Casa Oliva').fill('Café del Parque')
  await page.locator('textarea').fill('Café;Cortado;$ 3.100')
  await expect(page.locator('#menu')).toContainText('3.100')
  await page
    .getByRole('button', { name: 'Guardar borrador y crear cuenta' })
    .click()
  await expect(page.getByLabel('Correo electrónico')).toBeVisible()
  expect(
    await page.evaluate(() => sessionStorage.getItem('carta:primer-menu')),
  ).toContain('Cortado')
})

test('anonymous requests cannot manage billing or receive an unsigned payment notification', async ({
  request,
}) => {
  const checkout = await request.post('/api/checkout', {
    data: { planType: 'PRO' },
  })
  expect(checkout.status()).toBe(401)
  const webhook = await request.post('/api/mercadopago?data.id=example', {
    data: { type: 'subscription_preapproval', data: { id: 'example' } },
  })
  expect(webhook.status()).toBe(401)
})

test('measure the public menu after warming the server cache', async ({
  page,
  request,
}) => {
  const path = '/stores/cordoba/casa'
  expect((await request.get(path)).ok()).toBe(true)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto(path, { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { name: 'Empanadas' })).toBeVisible()
  const metrics = await page.evaluate(async () => {
    const [nav] = performance.getEntriesByType(
      'navigation',
    ) as PerformanceNavigationTiming[]
    const resources = performance.getEntriesByType(
      'resource',
    ) as PerformanceResourceTiming[]
    const scripts = resources.filter((r) =>
      new URL(r.name).pathname.endsWith('.js'),
    )
    const paints = await new Promise<PerformanceEntry[]>((resolve) => {
      const observer = new PerformanceObserver((list) => {
        observer.disconnect()
        resolve(list.getEntries())
      })
      observer.observe({ type: 'largest-contentful-paint', buffered: true })
    })
    return {
      ttfbMs: Math.round(nav.responseStart - nav.requestStart),
      lcpMs: Math.round(paints.at(-1)?.startTime ?? 0),
      scriptBodyKiB: Math.round(
        scripts.reduce((total, r) => total + r.encodedBodySize, 0) / 1024,
      ),
      identityRequests: resources.filter((r) =>
        new URL(r.name).pathname.startsWith('/api/auth/'),
      ).length,
    }
  })
  console.log('Local menu, Chromium', metrics)
  // Guard against silently adding the dashboard bundle to every QR visit.
  expect(metrics.scriptBodyKiB).toBeGreaterThan(0)
  expect(metrics.scriptBodyKiB).toBeLessThanOrEqual(180)
  expect(metrics.identityRequests).toBe(0)
  expect(metrics.lcpMs).toBeGreaterThan(0)
})

test('share feedback uses the canonical URL without writing to the system clipboard', async ({
  page,
  baseURL,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined })
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (url: string) => {
          document.body.dataset.testCopy = url
        },
      },
    })
  })
  const path = '/stores/cordoba/casa'
  await page.goto(path + '?ref=private')
  await page.getByRole('button', { name: 'Compartir carta' }).click()
  await expect(page.getByRole('status')).toHaveText('Enlace copiado')
  await expect(page.locator('body')).toHaveAttribute(
    'data-test-copy',
    baseURL + path,
  )
})
