import { setupPush, addLivePage, removeLivePage } from './push.js'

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
const PLUGIN_EVENTS_PATH = '/dsh-notifications-events'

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

// Every push renders its detailed payload. Showing nothing makes Chrome substitute
// its generic "site updated in the background" notice; the Host skips regular
// pushes while this browser has a connected DSH page, so in-page alerts win.
self.addEventListener('push', (event) => {
  event.waitUntil((async () => {
    let payload = {}
    try {
      const parsed = event.data ? event.data.json() : {}
      payload = parsed && typeof parsed === 'object' ? parsed : {}
    } catch (_error) { /* malformed payload */ }
    const title = typeof payload.title === 'string' && payload.title !== '' ? payload.title : 'DSH'
    const options = {
      body: typeof payload.body === 'string' ? payload.body : '',
      data: payload.data && typeof payload.data === 'object' ? payload.data : {},
      requireInteraction: payload.requireInteraction === true,
      silent: payload.silent === true,
    }
    if (typeof payload.tag === 'string' && payload.tag !== '') options.tag = payload.tag
    try { await self.registration.showNotification(title, options) } catch (_error) { /* unsupported options */ }
  })())
})

self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil((async () => {
    const oldEndpoint = event.oldSubscription && event.oldSubscription.endpoint
    if (typeof oldEndpoint !== 'string' || oldEndpoint === '') return
    try {
      let subscription = event.newSubscription
      if (!subscription) {
        const configResponse = await fetch('/api/dsh-notifications/push.config', {
          credentials: 'same-origin',
          cache: 'no-store',
        })
        if (!configResponse.ok) return
        const config = await configResponse.json()
        if (!config || typeof config.publicKey !== 'string' || config.publicKey === '') return
        const padding = '='.repeat((4 - config.publicKey.length % 4) % 4)
        const base64 = (config.publicKey + padding).replace(/-/g, '+').replace(/_/g, '/')
        const raw = atob(base64)
        const applicationServerKey = new Uint8Array(raw.length)
        for (let index = 0; index < raw.length; index += 1) applicationServerKey[index] = raw.charCodeAt(index)
        subscription = await self.registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey,
        })
      }
      if (!subscription) return
      await fetch('/api/dsh-notifications/push.renew', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ oldEndpoint, subscription: subscription.toJSON() }),
      })
    } catch (_error) { /* the page refreshes the subscription when it opens */ }
  })())
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const data = event.notification.data || {}
  const target = data.sessionId === undefined || data.sessionId === null || data.sessionId === ''
    ? '/'
    : '/?dsh-notifications-session=' + encodeURIComponent(String(data.sessionId))
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    if (event.action && data.requestKey !== undefined) {
      for (const client of windows) {
        try { await client.focus() } catch (_error) { /* focus refused */ }
        try { client.postMessage({ type: 'dsh-notifications:action', sessionId: data.sessionId, requestKey: data.requestKey, action: event.action }) } catch (_error) { /* client gone */ }
        return
      }
      try { await self.clients.openWindow(target) } catch (_error) { /* open refused */ }
      return
    }
    for (const client of windows) {
      try { await client.focus() } catch (_error) { /* focus refused */ }
      try { client.postMessage({ type: 'dsh-notifications:open', sessionId: data.sessionId }) } catch (_error) { /* client gone */ }
      return
    }
    try { await self.clients.openWindow(target) } catch (_error) { /* open refused */ }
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

/** Stream settled plugin-manager operations to open pages. */
function registerPluginEvents(ctx) {
  ctx.effect(() => {
    const connections = new Set()
    const presenceClients = new Map()
    const disposeRoute = ctx.webServer.register({
      kind: 'exact',
      path: PLUGIN_EVENTS_PATH,
      handler(req, res) {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          res.writeHead(405)
          res.end()
          return
        }
        let clientId = ''
        try {
          clientId = new URL(req.url ?? '/', 'http://localhost').searchParams.get('clientId')?.slice(0, 128) ?? ''
        } catch (_error) { /* malformed URL */ }
        res.writeHead(200, {
          'content-type': 'text/event-stream',
          'cache-control': 'no-cache, no-transform',
          connection: 'keep-alive',
          'x-accel-buffering': 'no',
        })
        res.write(': connected\n\n')
        if (req.method === 'HEAD') {
          res.end()
          return
        }
        connections.add(res)
        if (clientId !== '') {
          addLivePage(clientId, res)
          presenceClients.set(res, clientId)
        }
        const ping = setInterval(() => {
          try { res.write(': ping\n\n') } catch (_error) { /* connection closed */ }
        }, 20000)
        if (typeof ping.unref === 'function') ping.unref()
        res.on('close', () => {
          clearInterval(ping)
          connections.delete(res)
          const presenceClient = presenceClients.get(res)
          if (presenceClient !== undefined) {
            removeLivePage(presenceClient, res)
            presenceClients.delete(res)
          }
        })
      },
    })
    const offOperation = ctx.on('plugin-manager/operation', (operation) => {
      if (!operation || operation.phase !== 'settled') return
      const payload = {
        type: 'plugin-operation',
        id: operation.id,
        reason: operation.reason,
        target: operation.target ?? null,
        version: operation.version ?? null,
        application: operation.application,
        changed: operation.changed,
        errorCode: operation.errorCode ?? null,
        restartReason: operation.restartReason ?? null,
      }
      const line = 'data: ' + JSON.stringify(payload) + '\n\n'
      for (const res of connections) {
        try { res.write(line) } catch (_error) { /* connection closed */ }
      }
    })
    return () => {
      if (typeof offOperation === 'function') offOperation()
      disposeRoute()
      for (const [res, clientId] of presenceClients) removeLivePage(clientId, res)
      presenceClients.clear()
      for (const res of connections) {
        try { res.end() } catch (_error) { /* already closed */ }
      }
      connections.clear()
    }
  }, 'dsh-notifications: plugin events')
}

/**
 * Register the service worker route, plugin-operation stream, and summary projection.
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
  registerPluginEvents(ctx)
  const summaryHandle = await ctx.sessionProjections.register(summaryProjection)
  if (typeof ctx.inject === 'function') {
    ctx.inject(['credentials', 'connection', 'sessions', 'sessionTitle', 'agents'], (scope) => {
      void setupPush(scope, summaryHandle).catch((error) => {
        console.warn('[dsh-notifications] background push setup failed', error)
      })
    })
  }
}
