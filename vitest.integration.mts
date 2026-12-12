import { defineConfig } from 'vitest/config'
import unit from './vitest.config.mts'

export default defineConfig({
  resolve: unit.resolve,
  test: { include: ['scripts/*integration.test.ts'], testTimeout: 20_000 },
})
