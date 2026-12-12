import type { Instrumentation } from 'next'
import { metric } from '@vercel/functions'

// Avoid logging request URLs, payment data or user identifiers.
export const onRequestError: Instrumentation.onRequestError = (
  _error,
  _request,
  context,
) => {
  metric('server.errors', 1, { type: context.routeType })
}
