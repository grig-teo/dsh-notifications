/**
 * Web Push delivery for notifications while the DSH tab is closed.
 *
 * The Host owns the VAPID key, subscriber list, preference filtering, and the
 * event sources; the browser service worker only renders the delivered payload.
 * This module is optional: the rest of the bundle works when credentials,
 * connection, web-push, or one of the event sources is unavailable.
 */

const RECORD_KEY = 'dsh-notifications/push-state'
const CONFIG_ROUTE = '/api/dsh-notifications/push.config'
const SUBSCRIBE_ROUTE = '/api/dsh-notifications/push.subscribe'
const UNSUBSCRIBE_ROUTE = '/api/dsh-notifications/push.unsubscribe'
const TEST_ROUTE = '/api/dsh-notifications/push.test'
const RENEW_ROUTE = '/api/dsh-notifications/push.renew'
const VAPID_SUBJECT = 'https://github.com/grig-teo/dsh-notifications'
const PUSH_TTL_SECONDS = 3600
const CATEGORY_KEYS = ['finished', 'waiting', 'errors', 'schedule', 'jobs', 'subagents', 'plugins', 'longRunning']

/**
 * Live DSH page connections per browser identity. The existing plugin-event
 * EventSource is one long-lived connection per page, so it doubles as a
 * presence signal: a push must not be sent to a browser that already has a
 * page open, or the browser will treat the suppressed message as an unhandled
 * push.
 */
const livePages = new Map()

/** Add one live page connection for a browser identity. */
export function addLivePage(clientId, connection) {
  if (typeof clientId !== 'string' || clientId === '') return
  let connections = livePages.get(clientId)
  if (connections === undefined) {
    connections = new Set()
    livePages.set(clientId, connections)
  }
  connections.add(connection)
}

/** Remove one live page connection; drop the browser identity when none remain. */
export function removeLivePage(clientId, connection) {
  if (typeof clientId !== 'string' || clientId === '') return
  const connections = livePages.get(clientId)
  if (connections === undefined) return
  connections.delete(connection)
  if (connections.size === 0) livePages.delete(clientId)
}

/** Whether this browser currently has any open DSH page connected. */
export function hasLivePage(clientId) {
  if (typeof clientId !== 'string' || clientId === '') return false
  const connections = livePages.get(clientId)
  return connections !== undefined && connections.size > 0
}

const MESSAGES = {
  en: {
    session: 'DSH session',
    finished: 'Session finished',
    approval: 'Approval needed',
    approvalTool: 'Approval needed: {tool}',
    question: 'Waiting for your answer',
    planReview: 'Plan ready for review',
    workspace: 'Workspace: {folder}',
    subagentFinished: 'Subagent finished',
    error: 'Error',
    stillRunning: 'Still running',
    runningFor: 'Running for {minutes} min',
    scheduleStarted: 'Scheduled task triggered',
    jobCompleted: 'Job finished: {label}',
    jobFailed: 'Job failed: {label}',
    jobStopped: 'Job stopped: {label}',
    plugins: 'Plugins',
    pluginInstalled: 'Plugin installed',
    pluginRemoved: 'Plugin removed',
    pluginChanged: 'Plugin changed',
    pluginBundleChanged: 'Bundle changed',
    pluginApplied: 'Applied',
    pluginFailed: 'Failed',
    pluginRestartRequired: 'Restart required',
    pluginOverridden: 'Overridden',
    pluginCancelled: 'Cancelled',
    pluginOperationFailed: 'Plugin operation failed',
    pushTestTitle: 'Background push test',
    pushTestBody: 'This test appears even while DSH is open. Real background pushes arrive only when no DSH page is connected.',
  },
  zh: {
    session: 'DSH 会话',
    finished: '会话已结束',
    approval: '需要审批',
    approvalTool: '需要审批：{tool}',
    question: '等待你的回答',
    planReview: '计划待审核',
    workspace: '工作区：{folder}',
    subagentFinished: '子代理已完成',
    error: '错误',
    stillRunning: '仍在运行',
    runningFor: '已运行 {minutes} 分钟',
    scheduleStarted: '定时任务已触发',
    jobCompleted: '任务已完成：{label}',
    jobFailed: '任务失败：{label}',
    jobStopped: '任务已停止：{label}',
    plugins: '插件',
    pluginInstalled: '插件已安装',
    pluginRemoved: '插件已移除',
    pluginChanged: '插件已更改',
    pluginBundleChanged: '插件包已更改',
    pluginApplied: '已应用',
    pluginFailed: '失败',
    pluginRestartRequired: '需要重启',
    pluginOverridden: '被覆盖',
    pluginCancelled: '已取消',
    pluginOperationFailed: '插件操作失败',
    pushTestTitle: '后台推送测试',
    pushTestBody: '即使 DSH 已打开，此测试也会显示。真正的后台推送只会在没有连接 DSH 页面时出现。',
  },
  ru: {
    session: 'Сессия DSH',
    finished: 'Сессия завершена',
    approval: 'Требуется подтверждение',
    approvalTool: 'Требуется подтверждение: {tool}',
    question: 'Агент ждёт вашего ответа',
    planReview: 'План готов к проверке',
    workspace: 'Папка: {folder}',
    subagentFinished: 'Субагент завершён',
    error: 'Ошибка',
    stillRunning: 'Всё ещё выполняется',
    runningFor: 'Идёт уже {minutes} мин',
    scheduleStarted: 'Сработала задача по расписанию',
    jobCompleted: 'Задание завершено: {label}',
    jobFailed: 'Задание упало: {label}',
    jobStopped: 'Задание остановлено: {label}',
    plugins: 'Плагины',
    pluginInstalled: 'Плагин установлен',
    pluginRemoved: 'Плагин удалён',
    pluginChanged: 'Плагин изменён',
    pluginBundleChanged: 'Набор плагинов изменён',
    pluginApplied: 'Применено',
    pluginFailed: 'Ошибка',
    pluginRestartRequired: 'Нужен перезапуск',
    pluginOverridden: 'Перекрыто',
    pluginCancelled: 'Отменено',
    pluginOperationFailed: 'Операция с плагином не удалась',
    pushTestTitle: 'Проверка фонового push',
    pushTestBody: 'Этот тест появляется, даже если DSH открыт. Настоящие фоновые push-уведомления приходят только тогда, когда ни одна страница DSH не подключена.',
  },
}

function normalizeLocale(locale) {
  const base = String(locale || '').toLowerCase().split('-')[0]
  return MESSAGES[base] ? base : 'en'
}

function translator(locale) {
  const pack = MESSAGES[normalizeLocale(locale)]
  const fallback = MESSAGES.en
  return (key, params) => {
    let text = pack[key] ?? fallback[key] ?? key
    if (params) {
      for (const [name, value] of Object.entries(params)) text = text.replaceAll('{' + name + '}', String(value))
    }
    return text
  }
}

function trim(value, limit = 240) {
  const text = String(value || '').replace(/\s+/g, ' ').trim()
  if (text === '') return ''
  return text.length > limit ? text.slice(0, limit - 1).trimEnd() + '…' : text
}

function resolveLocalized(value, locale) {
  if (typeof value === 'string') return value
  if (!value || typeof value !== 'object') return ''
  const lang = normalizeLocale(locale)
  if (typeof value[lang] === 'string') return value[lang]
  return typeof value.en === 'string' ? value.en : ''
}

function isClock(value) {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
}

function clockMinutes(value) {
  if (!isClock(value)) return -1
  const [hours, minutes] = value.split(':')
  return Number(hours) * 60 + Number(minutes)
}

function timeValue(value, fallback) {
  if (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < 1440) return value
  const minutes = clockMinutes(value)
  return minutes >= 0 ? minutes : fallback
}

function folderName(cwd) {
  if (typeof cwd !== 'string') return ''
  const trimmed = cwd.replace(/[\\/]+$/, '')
  if (trimmed === '') return ''
  const index = Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\'))
  return index >= 0 ? trimmed.slice(index + 1) : trimmed
}

function sessionDetails(ctx, sessionId) {
  let session
  if (sessionId !== undefined) {
    try { session = ctx.sessions.get(sessionId) } catch (_error) { /* session unavailable */ }
  }
  let title = ''
  if (session) {
    try { title = ctx.sessionTitle.get(session)?.title || '' } catch (_error) { /* title unavailable */ }
  }
  const folder = folderName(session && session.header && session.header.cwd)
  return { session, title, folder }
}

function titleFor(t, info) {
  return info.title || info.folder || t('session')
}

function workspaceLine(t, info) {
  return info.folder ? t('workspace', { folder: info.folder }) : ''
}

function textOrEmpty(value, limit = 240) {
  return trim(value, limit)
}

function sanitizePrefs(raw) {
  const value = raw && typeof raw === 'object' ? raw : {}
  const categories = {}
  for (const key of CATEGORY_KEYS) {
    categories[key] = value.categories && typeof value.categories[key] === 'boolean'
      ? value.categories[key]
      : true
  }
  const minutes = Number(value.longRunningMinutes)
  return {
    master: value.master !== false,
    pushEnabled: value.pushEnabled !== false,
    categories,
    quietEnabled: value.quietEnabled === true,
    quietStart: timeValue(value.quietStart, 22 * 60),
    quietEnd: timeValue(value.quietEnd, 7 * 60),
    longRunningMinutes: Number.isFinite(minutes) ? Math.min(1440, Math.max(0, Math.round(minutes))) : 10,
    sound: value.sound !== false,
    locale: typeof value.locale === 'string' ? value.locale.slice(0, 32) : 'en',
    timeZone: typeof value.timeZone === 'string' ? value.timeZone.slice(0, 80) : '',
  }
}

function storefrontSubscription(raw) {
  if (!raw || typeof raw !== 'object') return null
  const subscription = raw.subscription && typeof raw.subscription === 'object' ? raw.subscription : raw
  const endpoint = subscription.endpoint
  const keys = subscription.keys
  if (typeof endpoint !== 'string' || !/^https:\/\//.test(endpoint) || endpoint.length > 2048) return null
  if (!keys || typeof keys.auth !== 'string' || typeof keys.p256dh !== 'string') return null
  if (keys.auth.length > 256 || keys.p256dh.length > 256) return null
  return {
    endpoint,
    expirationTime: typeof subscription.expirationTime === 'number' ? subscription.expirationTime : null,
    keys: { auth: keys.auth, p256dh: keys.p256dh },
    clientId: typeof raw.clientId === 'string' ? raw.clientId.slice(0, 128) : '',
    prefs: sanitizePrefs(raw.prefs),
  }
}

function localMinutes(timeZone) {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: timeZone || undefined,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date())
    const hour = Number(parts.find(part => part.type === 'hour')?.value)
    const minute = Number(parts.find(part => part.type === 'minute')?.value)
    if (Number.isFinite(hour) && Number.isFinite(minute)) return hour * 60 + minute
  } catch (_error) { /* invalid zone */ }
  return null
}

function quietNow(prefs) {
  if (!prefs.quietEnabled) return false
  const start = prefs.quietStart
  const end = prefs.quietEnd
  if (typeof start !== 'number' || typeof end !== 'number') return false
  if (start < 0 || start >= 1440 || end < 0 || end >= 1440 || start === end) return false
  const now = localMinutes(prefs.timeZone)
  if (now === null) return false
  return start < end ? now >= start && now < end : now >= start || now < end
}

function allowsCategory(subscription, category) {
  const prefs = subscription.prefs
  if (prefs.master === false || prefs.pushEnabled === false) return false
  if (prefs.categories[category] === false) return false
  if (category !== 'waiting' && category !== 'errors' && quietNow(prefs)) return false
  return true
}

function jsonResponse(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  })
}

async function readJson(request) {
  try { return await request.json() } catch (_error) { return null }
}

/**
 * Install Web Push state, routes, and Host event observers when the required
 * services and the optional library are available.
 * @param ctx - Host context with credentials, connection, sessions, sessionTitle, and agents.
 * @param summaryHandle - the bundle's summary projection handle.
 */
export async function setupPush(ctx, summaryHandle) {
  let webpush
  try {
    webpush = await import('web-push')
  } catch (error) {
    console.warn('[dsh-notifications] web-push is not installed; background push is disabled', error)
    return
  }

  let state = null
  let mutationQueue = Promise.resolve()

  async function loadState() {
    const record = await ctx.credentials.readRecord(RECORD_KEY)
    const payload = record && record.kind === 'grant' && record.payload && typeof record.payload === 'object'
      ? record.payload
      : {}
    let vapid = payload.vapid && typeof payload.vapid.publicKey === 'string'
      && typeof payload.vapid.privateKey === 'string'
      ? payload.vapid
      : null
    let subscriptions = Array.isArray(payload.subscriptions)
      ? payload.subscriptions.map(entry => storefrontSubscription(entry)).filter(Boolean)
      : []
    if (vapid === null) {
      vapid = webpush.generateVAPIDKeys()
      subscriptions = []
      await ctx.credentials.modifyRecord(RECORD_KEY, async () => ({
        kind: 'grant',
        payload: { vapid, subscriptions },
      }))
    }
    state = { vapid, subscriptions }
  }

  await loadState()

  function serialize(task) {
    const next = mutationQueue.then(task, task)
    mutationQueue = next.then(() => undefined, () => undefined)
    return next
  }

  function persistNow() {
    const payload = { vapid: state.vapid, subscriptions: state.subscriptions }
    return ctx.credentials.modifyRecord(RECORD_KEY, async () => ({ kind: 'grant', payload }))
  }

  async function updateSubscriptions(mutator) {
    return serialize(async () => {
      const changed = await mutator(state.subscriptions)
      if (changed !== false) await persistNow()
      return changed
    })
  }

  function pushPayload(category, build, { accept, onDelivered } = {}) {
    if (state === null || state.subscriptions.length === 0) return Promise.resolve()
    const targets = state.subscriptions.filter((subscription) => {
      // A subscription without a browser identity predates presence tracking and
      // cannot be checked for an open page. Skip it rather than risk a hidden
      // push, which Chrome turns into its generic background-update notice.
      if (!subscription.clientId) return false
      if (hasLivePage(subscription.clientId)) return false
      if (!allowsCategory(subscription, category)) return false
      if (accept && !accept(subscription)) return false
      return true
    })
    if (targets.length === 0) return Promise.resolve()
    return Promise.allSettled(targets.map(async (subscription) => {
      const t = translator(subscription.prefs.locale)
      const spec = build({ t, locale: subscription.prefs.locale, prefs: subscription.prefs })
      if (!spec) return
      const payload = {
        title: String(spec.title || t('session')),
        body: String(spec.body || ''),
        tag: spec.tag,
        data: spec.data || {},
        requireInteraction: spec.requireInteraction === true,
        silent: subscription.prefs.sound === false,
        force: spec.force === true,
      }
      try {
        await webpush.sendNotification(
          { endpoint: subscription.endpoint, keys: subscription.keys, expirationTime: subscription.expirationTime },
          JSON.stringify(payload),
          {
            vapidDetails: {
              subject: VAPID_SUBJECT,
              publicKey: state.vapid.publicKey,
              privateKey: state.vapid.privateKey,
            },
            TTL: PUSH_TTL_SECONDS,
            urgency: spec.urgency || 'normal',
            timeout: 10000,
          },
        )
        if (onDelivered) onDelivered(subscription, payload)
      } catch (error) {
        const status = error && (error.statusCode ?? error.status)
        if (status === 404 || status === 410) {
          void updateSubscriptions((subscriptions) => {
            const index = subscriptions.findIndex(entry => entry.endpoint === subscription.endpoint)
            if (index < 0) return false
            subscriptions.splice(index, 1)
            return true
          }).catch(() => {})
        } else {
          const detail = error && typeof error === 'object' && error.body !== undefined
            ? String(error.body).slice(0, 300)
            : ''
          console.warn('[dsh-notifications] push delivery failed', status ?? '', error instanceof Error ? error.message : '', detail)
        }
      }
    }))
  }

  // ---- authenticated Fetch routes ----------------------------------------
  ctx.effect(() => ctx.connection.fetch.register({
    path: CONFIG_ROUTE,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: async () => jsonResponse({ publicKey: state.vapid.publicKey }),
  }), 'dsh-notifications: push config route')

  ctx.effect(() => ctx.connection.fetch.register({
    path: SUBSCRIBE_ROUTE,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: async (request) => {
      const body = await readJson(request)
      const subscription = storefrontSubscription(body)
      if (subscription === null) return jsonResponse({ error: 'invalid-subscription' }, 400)
      const changed = await updateSubscriptions((subscriptions) => {
        const index = subscriptions.findIndex(entry => entry.endpoint === subscription.endpoint)
        if (index >= 0) {
          subscriptions[index] = subscription
          return true
        }
        if (subscriptions.length >= 100) return false
        subscriptions.push(subscription)
        return true
      })
      if (changed === false) return jsonResponse({ error: 'subscription-limit' }, 409)
      return jsonResponse({ ok: true })
    },
  }), 'dsh-notifications: push subscribe route')

  ctx.effect(() => ctx.connection.fetch.register({
    path: RENEW_ROUTE,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: async (request) => {
      const body = await readJson(request)
      const oldEndpoint = body && typeof body.oldEndpoint === 'string' ? body.oldEndpoint : ''
      if (oldEndpoint === '') return jsonResponse({ error: 'invalid-endpoint' }, 400)
      const old = state.subscriptions.find(entry => entry.endpoint === oldEndpoint)
      if (old === undefined) return jsonResponse({ error: 'unknown-subscription' }, 404)
      const renewed = storefrontSubscription({ subscription: body.subscription, prefs: old.prefs, clientId: old.clientId })
      if (renewed === null) return jsonResponse({ error: 'invalid-subscription' }, 400)
      await updateSubscriptions((subscriptions) => {
        if (!subscriptions.some(entry => entry.endpoint === oldEndpoint)) return false
        for (let index = subscriptions.length - 1; index >= 0; index -= 1) {
          if (subscriptions[index].endpoint === oldEndpoint) continue
          if (subscriptions[index].endpoint === renewed.endpoint) subscriptions.splice(index, 1)
        }
        const oldIndex = subscriptions.findIndex(entry => entry.endpoint === oldEndpoint)
        if (oldIndex >= 0) subscriptions[oldIndex] = renewed
        else subscriptions.push(renewed)
        return true
      })
      return jsonResponse({ ok: true })
    },
  }), 'dsh-notifications: push renew route')

  ctx.effect(() => ctx.connection.fetch.register({
    path: UNSUBSCRIBE_ROUTE,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: async (request) => {
      const body = await readJson(request)
      const endpoint = body && typeof body.endpoint === 'string' ? body.endpoint : ''
      if (endpoint === '') return jsonResponse({ error: 'invalid-endpoint' }, 400)
      await updateSubscriptions((subscriptions) => {
        const index = subscriptions.findIndex(entry => entry.endpoint === endpoint)
        if (index < 0) return false
        subscriptions.splice(index, 1)
        return true
      })
      return jsonResponse({ ok: true })
    },
  }), 'dsh-notifications: push unsubscribe route')

  ctx.effect(() => ctx.connection.fetch.register({
    path: TEST_ROUTE,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: async (request) => {
      const body = await readJson(request)
      const endpoint = body && typeof body.endpoint === 'string' ? body.endpoint : ''
      const subscription = state.subscriptions.find(entry => entry.endpoint === endpoint)
      if (subscription === undefined) return jsonResponse({ error: 'unknown-subscription' }, 404)
      const t = translator(subscription.prefs.locale)
      const payload = {
        title: t('pushTestTitle'),
        body: t('pushTestBody'),
        tag: 'dsh-push-test',
        data: {},
        requireInteraction: false,
        silent: subscription.prefs.sound === false,
        force: true,
      }
      try {
        await webpush.sendNotification(
          { endpoint: subscription.endpoint, keys: subscription.keys, expirationTime: subscription.expirationTime },
          JSON.stringify(payload),
          {
            vapidDetails: {
              subject: VAPID_SUBJECT,
              publicKey: state.vapid.publicKey,
              privateKey: state.vapid.privateKey,
            },
            TTL: PUSH_TTL_SECONDS,
            urgency: 'normal',
            timeout: 10000,
          },
        )
      } catch (error) {
        const status = error ? (error.statusCode ?? error.status ?? null) : null
        const detail = error && typeof error === 'object' && error.body !== undefined
          ? String(error.body).slice(0, 300)
          : ''
        console.warn('[dsh-notifications] test push failed', status ?? '', detail)
        return jsonResponse({ error: 'push-failed', status }, 502)
      }
      return jsonResponse({ ok: true })
    },
  }), 'dsh-notifications: push test route')

  // ---- session lifecycle, errors, and long-running reminders -------------
  const previousRunning = new Map()
  const runningSince = new Map()
  const lastLongRunning = new Map()

  const summaryFor = (session) => {
    try {
      if (!session || !summaryHandle) return ''
      const value = summaryHandle.stateOf(session)
      return typeof value === 'string' ? value : ''
    } catch (_error) {
      return ''
    }
  }

  function notifyFinished(sessionId) {
    const info = sessionDetails(ctx, sessionId)
    const subagent = !!(info.session && info.session.header && info.session.header.origin === 'subagent')
    const summary = summaryFor(info.session)
    const category = subagent ? 'subagents' : 'finished'
    void pushPayload(category, ({ t }) => {
      const lines = []
      if (subagent) lines.push(t('subagentFinished'))
      lines.push(summary || t('finished'))
      const workspace = workspaceLine(t, info)
      if (workspace !== '') lines.push(workspace)
      return {
        title: titleFor(t, info),
        body: lines.join('\n'),
        tag: 'dsh-' + (subagent ? 'subagent' : 'done') + '-' + String(sessionId),
        data: { sessionId },
        urgency: 'normal',
      }
    })
  }

  try {
    for (const agent of ctx.agents.list()) {
      const sessionId = agent && agent.session && agent.session.id
      if (sessionId === undefined) continue
      const running = agent.status === 'running'
      previousRunning.set(sessionId, running)
      if (running) runningSince.set(sessionId, Date.now())
    }
  } catch (_error) { /* no live agents */ }

  ctx.on('api-session/status', (sessionId, running) => {
    const before = previousRunning.get(sessionId)
    previousRunning.set(sessionId, running)
    if (running) {
      if (before !== true) runningSince.set(sessionId, Date.now())
      return
    }
    if (before === true) notifyFinished(sessionId)
    runningSince.delete(sessionId)
    for (const key of [...lastLongRunning.keys()]) {
      if (key.endsWith('\u0000' + String(sessionId))) lastLongRunning.delete(key)
    }
  })

  ctx.on('api-session/error', (sessionId, message) => {
    const info = sessionDetails(ctx, sessionId)
    void pushPayload('errors', ({ t }) => {
      const lines = [t('error'), textOrEmpty(message)]
      const workspace = workspaceLine(t, info)
      if (workspace !== '') lines.push(workspace)
      return {
        title: titleFor(t, info),
        body: lines.join('\n'),
        tag: 'dsh-error-' + String(sessionId),
        data: { sessionId },
        urgency: 'high',
      }
    })
  })

  const longRunningTimer = setInterval(() => {
    if (runningSince.size === 0) return
    const now = Date.now()
    for (const [sessionId, started] of runningSince) {
      const info = sessionDetails(ctx, sessionId)
      void pushPayload('longRunning', ({ t }) => {
        const minutes = Math.max(1, Math.round((Date.now() - started) / 60000))
        const lines = [t('stillRunning'), t('runningFor', { minutes })]
        const workspace = workspaceLine(t, info)
        if (workspace !== '') lines.push(workspace)
        return {
          title: titleFor(t, info),
          body: lines.join('\n'),
          tag: 'dsh-running-' + String(sessionId),
          data: { sessionId },
        }
      }, {
        accept: (subscription) => {
          const minutes = subscription.prefs.longRunningMinutes
          if (!Number.isFinite(minutes) || minutes <= 0) return false
          const key = subscription.endpoint + '\u0000' + String(sessionId)
          const last = lastLongRunning.get(key) || 0
          return now - started >= minutes * 60000 && (last === 0 || now - last >= minutes * 60000)
        },
        onDelivered: (subscription) => {
          lastLongRunning.set(subscription.endpoint + '\u0000' + String(sessionId), Date.now())
        },
      })
    }
  }, 30000)
  if (typeof longRunningTimer.unref === 'function') longRunningTimer.unref()
  ctx.effect(() => () => clearInterval(longRunningTimer), 'dsh-notifications: long-running host timer')

  // ---- approvals and questions -------------------------------------------
  ctx.on('approval/request', function (request, next) {
    const sessionId = request && request.agent && request.agent.session && request.agent.session.id
    const info = sessionDetails(ctx, sessionId)
    void pushPayload('waiting', ({ t, locale }) => {
      const lines = []
      lines.push(request && request.toolName
        ? t('approvalTool', { tool: String(request.toolName) })
        : t('approval'))
      const reason = textOrEmpty(resolveLocalized(request && request.displayReason, locale))
      if (reason !== '') lines.push(reason)
      const workspace = workspaceLine(t, info)
      if (workspace !== '') lines.push(workspace)
      return {
        title: titleFor(t, info),
        body: lines.join('\n'),
        tag: 'dsh-input-' + String(sessionId ?? 'approval'),
        data: sessionId === undefined ? {} : { sessionId },
        requireInteraction: true,
        urgency: 'high',
      }
    })
    return next()
  }, { prepend: true, global: true })

  ctx.on('user-questions/request', function (request, next) {
    const sessionId = request && request.agent && request.agent.session && request.agent.session.id
    const info = sessionDetails(ctx, sessionId)
    const questions = Array.isArray(request && request.questions) ? request.questions : []
    const plan = questions.some(question => question && question.intent && question.intent.kind === 'plan-review')
    const excerpt = textOrEmpty(questions[0] && questions[0].question)
    void pushPayload('waiting', ({ t }) => {
      const lines = [t(plan ? 'planReview' : 'question')]
      if (excerpt !== '') lines.push(excerpt)
      const workspace = workspaceLine(t, info)
      if (workspace !== '') lines.push(workspace)
      return {
        title: titleFor(t, info),
        body: lines.join('\n'),
        tag: 'dsh-input-' + String(sessionId ?? 'question'),
        data: sessionId === undefined ? {} : { sessionId },
        requireInteraction: true,
        urgency: 'high',
      }
    })
    return next()
  }, { prepend: true, global: true })

  // ---- plugin-manager operations -----------------------------------------
  ctx.on('plugin-manager/operation', (operation) => {
    if (!operation || operation.phase !== 'settled') return
    const application = operation.application
    if (operation.changed !== true && application !== 'failed'
      && application !== 'restart-required' && application !== 'overridden'
      && !operation.errorCode) return
    const failed = application === 'failed'
    void pushPayload('plugins', ({ t }) => {
      const reasonKey = operation.reason === 'install'
        ? 'pluginInstalled'
        : operation.reason === 'remove'
          ? 'pluginRemoved'
          : operation.reason === 'bundle' ? 'pluginBundleChanged' : 'pluginChanged'
      const lines = [t(failed ? 'pluginOperationFailed' : reasonKey)]
      if (operation.target) {
        lines.push(String(operation.target) + (operation.version ? ' ' + String(operation.version) : ''))
      } else if (operation.version) {
        lines.push(String(operation.version))
      }
      if (failed) {
        if (operation.errorCode) lines.push(String(operation.errorCode))
      } else {
        const statusKey = application === 'restart-required'
          ? 'pluginRestartRequired'
          : application === 'overridden'
            ? 'pluginOverridden'
            : application === 'cancelled' ? 'pluginCancelled' : 'pluginApplied'
        lines.push(t(statusKey))
      }
      return {
        title: t('plugins'),
        body: lines.join('\n'),
        tag: 'dsh-plugin-' + String(operation.id || Date.now()),
        data: {},
      }
    })
  })

  // ---- scheduled deliveries ----------------------------------------------
  if (typeof ctx.inject === 'function') {
    ctx.inject(['schedule'], (scheduleCtx) => {
      scheduleCtx.effect(() => {
        let disposed = false
        let debounce
        let refreshSeq = 0
        const seen = new Map()
        let seeded = false
        const refresh = async () => {
          const seq = ++refreshSeq
          let entries
          try { entries = await scheduleCtx.schedule.catalog() } catch (_error) { return }
          if (disposed || seq !== refreshSeq || !Array.isArray(entries)) return
          for (const entry of entries) {
            if (!entry || entry.id === undefined) continue
            const receipt = entry.lastDelivery
            const key = receipt ? String(receipt.messageId || receipt.scheduledAt || '') : ''
            const previous = seen.get(entry.id)
            seen.set(entry.id, key)
            if (!seeded || key === '' || key === previous) continue
            const sessionId = receipt.targetSessionId
            const info = sessionDetails(ctx, sessionId)
            void pushPayload('schedule', ({ t }) => {
              const lines = [t('scheduleStarted')]
              const prompt = textOrEmpty(entry.prompt)
              if (prompt !== '') lines.push(prompt)
              const workspace = workspaceLine(t, info)
              if (workspace !== '') lines.push(workspace)
              return {
                title: String(entry.title || t('scheduleStarted')),
                body: lines.join('\n'),
                tag: 'dsh-schedule-' + String(entry.id),
                data: sessionId === undefined ? {} : { sessionId },
              }
            })
          }
          seeded = true
        }
        const onChanged = () => {
          if (debounce !== undefined) clearTimeout(debounce)
          debounce = setTimeout(() => {
            debounce = undefined
            void refresh()
          }, 500)
        }
        const offChanged = scheduleCtx.on('schedule/changed', onChanged)
        void refresh()
        return () => {
          disposed = true
          if (debounce !== undefined) clearTimeout(debounce)
          if (typeof offChanged === 'function') offChanged()
        }
      }, 'dsh-notifications: schedule push source')
    })
  }

  // ---- background jobs ----------------------------------------------------
  if (typeof ctx.inject === 'function') {
    ctx.inject(['jobs'], (jobsCtx) => {
      jobsCtx.effect(() => jobsCtx.jobs.events.subscribe({ owners: 'all' }, (event) => {
        if (!event || event.type !== 'settled') return
        const job = event.job
        if (!job || (job.status !== 'completed' && job.status !== 'failed' && job.status !== 'killed')) return
        const info = sessionDetails(ctx, job.owner)
        void pushPayload('jobs', ({ t }) => {
          const label = textOrEmpty(job.label) || String(job.kind || job.id)
          const heading = job.status === 'completed'
            ? t('jobCompleted', { label })
            : job.status === 'failed'
              ? t('jobFailed', { label })
              : t('jobStopped', { label })
          const lines = [heading]
          const detail = textOrEmpty(job.detail)
          if (detail !== '') lines.push(detail)
          const workspace = workspaceLine(t, info)
          if (workspace !== '') lines.push(workspace)
          return {
            title: titleFor(t, info),
            body: lines.join('\n'),
            tag: 'dsh-job-' + String(job.id),
            data: job.owner === undefined ? {} : { sessionId: job.owner },
          }
        })
      }), 'dsh-notifications: job push source')
    })
  }
}
