/**
 * Host half of the notifications bundle.
 *
 * - Serves the minimal service worker that Chrome on Android needs for
 *   `ServiceWorkerRegistration.showNotification()` and notification clicks.
 * - Registers a summary projection so a finished Session's notification can
 *   carry the last assistant text without a separate history request.
 */
export const inject = ['webServer', 'sessionProjections']

const SERVICE_WORKER_PATH = '/dsh-notifications-worker.js'

/** Session projection key carrying the latest assistant summary text. */
const SUMMARY_KEY = 'dsh-notifications-summary'
const SUMMARY_MAX_LENGTH = 240

const SERVICE_WORKER_SOURCE = `/* DSH desktop notifications service worker. */
self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const data = event.notification.data || {}
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const client of windows) {
      try { await client.focus() } catch (_error) { /* focus refused */ }
      try { client.postMessage({ type: 'dsh-notifications:open', sessionId: data.sessionId }) } catch (_error) { /* client gone */ }
      return
    }
    try { await self.clients.openWindow('/') } catch (_error) { /* open refused */ }
  })())
})
`

/**
 * Minimal validator the projection registry can call: it requires only
 * `parse` at runtime, so the bundle needs no schema dependency.
 */
const summarySchema = {
  parse(value) {
    if (typeof value !== 'string') throw new TypeError('notification summary must be a string')
    return value
  },
}

/** Turn assistant Markdown into one plain notification line. */
function plainText(text) {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, '')
    .replace(/^[ \t]*[>*+-][ \t]+/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Extract the readable text of one assistant message. */
function assistantSummary(message) {
  const content = message && Array.isArray(message.content) ? message.content : []
  const parts = []
  for (const block of content) {
    if (block && block.type === 'text' && typeof block.text === 'string') parts.push(block.text)
  }
  const text = plainText(parts.join('\n'))
  if (text === '') return ''
  return text.length > SUMMARY_MAX_LENGTH
    ? text.slice(0, SUMMARY_MAX_LENGTH - 1).trimEnd() + '…'
    : text
}

/** Latest readable assistant text for one Session. */
const summaryProjection = {
  key: SUMMARY_KEY,
  stateVersion: 1,
  stateSchema: summarySchema,
  init: () => '',
  apply: (state, event) => {
    if (event.type === 'turn/start') return ''
    if (event.type !== 'assistant/message') return state
    const summary = assistantSummary(event.data && event.data.message)
    return summary === '' ? state : summary
  },
  wire: {
    viewSchema: summarySchema,
    view: state => state,
  },
}

/**
 * Register the service worker route and the Session summary projection.
 * @param ctx - Host plugin context with the Web server and projection registry.
 */
export async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: SERVICE_WORKER_PATH,
    resource: () => new Response(SERVICE_WORKER_SOURCE, {
      headers: {
        'content-type': 'text/javascript; charset=utf-8',
        'cache-control': 'no-cache, no-store',
        'service-worker-allowed': '/',
      },
    }),
  }), 'dsh-notifications: service worker route')
  await ctx.sessionProjections.register(summaryProjection)
}
