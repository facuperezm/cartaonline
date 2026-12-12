import { once } from 'node:events'
import { createServer } from 'node:net'
import { createInterface } from 'node:readline'
import { test, expect } from '@playwright/test'

// Requires the local owner fixture and SMTP_URL=smtp://127.0.0.1:25271.
// Receive exactly one message in memory. No delivery and no test bypass in the app.
async function withInbox(run: (getCode: () => string) => Promise<void>) {
  let otp = ''
  const inbox = createServer((socket) => {
    socket.write('220 localhost\r\n')
    let body = false
    createInterface({ input: socket }).on('line', (line) => {
      if (body && line !== '.') {
        const digits = line.match(/\b\d{6}\b/)
        if (digits) otp = digits[0]
        return
      }
      body = line === 'DATA'
      if (line === 'QUIT') socket.end('221 OK\r\n')
      else socket.write(body ? '354 Continue\r\n' : '250 OK\r\n')
    })
  })
  inbox.listen(25271, '127.0.0.1')
  await once(inbox, 'listening')
  try {
    await run(() => otp)
  } finally {
    inbox.close()
  }
}

test('returning owner must verify email before recovering the original restaurant', async ({
  page,
  baseURL,
}) => {
  expect(new URL(baseURL ?? '').hostname).toBe('127.0.0.1')
  await withInbox(async (getCode) => {
    await page.goto('/dashboard/stores')
    await expect(page).toHaveURL(/\/sign-in/)
    await page.getByLabel('Correo electrónico').fill('owner@example.test')
    await page.getByRole('button', { name: 'Recibir código' }).click()
    const field = page.getByLabel('Código de 6 dígitos')
    await expect(field).toBeVisible()
    const otp = getCode()
    expect(otp).toMatch(/^\d{6}$/)
    await field.fill(otp === '123456' ? '123457' : '123456')
    const enter = page.getByRole('button', { name: 'Entrar a mi panel' })
    await enter.click()
    await expect(page.getByText(/Código incorrecto/)).toBeVisible()
    await field.fill(otp)
    await enter.click()
    await expect(page.getByText('Casa Córdoba').first()).toBeVisible()
    await page.goto('/dashboard/stores/casa')
    await expect(page.getByText('Empanadas').first()).toBeVisible()
    await page.goto('/dashboard/billing')
    await expect(page.getByText('29.900').first()).toBeVisible()
    await expect(page.getByText('299.000').first()).toBeVisible()
    if (process.env.USAGE_ADMIN_ID === 'demo-owner') {
      await page.getByRole('link', { name: 'Uso de IA' }).click()
      await expect(page.getByText('Intentos de lectura')).toBeVisible()
    }
    await page.goto('/sign-out')
    await page.getByRole('button', { name: 'Cerrar sesión' }).click()
    await expect(page).toHaveURL('/')
    await page.goto('/dashboard/stores')
    await expect(page).toHaveURL(/\/sign-in/)
  })
})

test('a new owner publishes their draft and guests see price changes on the same QR link', async ({
  page,
  baseURL,
  browser,
}) => {
  expect(new URL(baseURL ?? '').hostname).toBe('127.0.0.1')
  await withInbox(async (getCode) => {
    const suffix = crypto.randomUUID().slice(0, 8)
    await page.goto('/crear')
    await page.getByPlaceholder('Casa Oliva').fill('Café ' + suffix)
    await page.locator('textarea').fill('Café;Cortado;3100')
    await page
      .getByRole('button', { name: 'Guardar borrador y crear cuenta' })
      .click()
    await page.getByLabel('Correo electrónico').fill(suffix + '@example.test')
    await page.getByRole('button', { name: 'Recibir código' }).click()
    const field = page.getByLabel('Código de 6 dígitos')
    await expect(field).toBeVisible()
    await field.fill(getCode())
    await page.getByRole('button', { name: 'Entrar a mi panel' }).click()
    await page.getByRole('button', { name: 'Publicar mi carta' }).click()
    const link = page.getByRole('link', { name: /Ver carta publicada/ })
    await expect(link).toBeVisible()
    const qr = await link.getAttribute('href')
    expect(qr).toContain(baseURL + '/stores/carta/')
    const guest = await browser.newPage()
    try {
      await guest.goto(qr!)
      await expect(
        guest.getByText('3.100', { exact: false }).first(),
      ).toBeVisible()
      await page
        .getByRole('button', { name: /Cambiar precio de Cortado/ })
        .click()
      await page.getByLabel('Precio de Cortado en pesos').fill('3500')
      await page.getByRole('button', { name: 'Guardar', exact: true }).click()
      await expect(
        page.getByRole('button', { name: /Cambiar precio de Cortado.*3.500/ }),
      ).toBeVisible()
      await guest.reload()
      await expect(
        guest.getByText('3.500', { exact: false }).first(),
      ).toBeVisible()
      const editorUrl = page.url()
      await page.getByRole('tab', { name: 'Avanzado' }).click()
      await page.getByRole('button', { name: 'Ocultar carta' }).click()
      await expect(page).toHaveURL('/dashboard/stores')
      await guest.reload()
      await expect(
        guest.getByRole('heading', { name: 'Carta en pausa' }),
      ).toBeVisible()
      await expect(guest.getByText('Cortado')).toHaveCount(0)
      await page.goto(editorUrl)
      await page.getByRole('tab', { name: 'Avanzado' }).click()
      await page.getByRole('button', { name: 'Publicar carta' }).click()
      await expect(page).toHaveURL('/dashboard/stores')
      await guest.reload()
      await expect(
        guest.getByRole('heading', { name: 'Cortado' }),
      ).toBeVisible()
      await page.goto('/dashboard/billing')
      await expect(page.getByText(/Probá Pro hasta/)).toBeVisible()
      await page.goto('/dashboard/uso')
      await expect(page.getByRole('heading', { name: '404' })).toBeVisible()
      await expect(page.getByText('Intentos de lectura')).toHaveCount(0)
      await expect(page.getByRole('link', { name: 'Uso de IA' })).toHaveCount(0)
    } finally {
      await guest.close()
    }
  })
})
