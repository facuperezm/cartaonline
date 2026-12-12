import { toNextJsHandler } from 'better-auth/next-js'
import { identity } from '@/lib/auth'

export const { GET, POST } = toNextJsHandler(identity)
