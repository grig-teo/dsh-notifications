/**
 * Browser half of the desktop notifications bundle.
 *
 * Two surfaces share one module:
 * - a Settings > General row that asks for browser notification permission and
 *   stores this browser's opt-in in localStorage;
 * - a background subscription to the unified Session status that raises a
 *   notification when a session finishes or waits for the user, but only while
 *   the page is hidden, unfocused, or showing another session.
 *
 * Delivery prefers a service worker (`registration.showNotification`) because
 * Chrome on Android refuses `new Notification(...)`; the page constructor stays
 * as the fallback for browsers without that service-worker capability.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-notifications',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const useId = typeof React.useId === 'function' ? React.useId : () => 'dsh'

    const NS = 'dsh.notifications'
    const STORAGE_KEY = 'dsh.notifications.enabled'
    const SERVICE_WORKER_PATH = '/dsh-notifications-worker.js'
    const SUMMARY_KEY = 'dsh-notifications-summary'

    const DICTS = {
      en: {
        title: 'Desktop notifications',
        description: 'Show a browser notification when a session finishes or needs your answer. Works while the DSH tab is in the background; your browser asks for permission when you turn this on.',
        blocked: 'Notifications are blocked for this site. Allow them in your browser settings, then try again.',
        notGranted: 'Notification permission was not granted. Allow notifications for this site to turn this on.',
        unsupported: 'This browser does not support notifications.',
        test: 'Send a test notification',
        testBody: 'Desktop notifications are working.',
        session: 'DSH session',
        finished: 'Session finished',
        approval: 'Approval needed',
        approvalTool: 'Approval needed: {tool}',
        question: 'Waiting for your answer',
        planReview: 'Plan ready for review',
        workspace: 'Workspace: {folder}',
      },
      zh: {
        title: '桌面通知',
        description: '会话结束或需要你回答时显示浏览器通知，DSH 标签页在后台或未聚焦时同样有效；开启时浏览器会请求通知权限。',
        blocked: '此站点已被禁止发送通知。请在浏览器设置中允许通知后重试。',
        notGranted: '未获得通知权限。请允许此站点发送通知后再开启。',
        unsupported: '此浏览器不支持通知。',
        test: '发送测试通知',
        testBody: '桌面通知工作正常。',
        session: 'DSH 会话',
        finished: '会话已结束',
        approval: '需要审批',
        approvalTool: '需要审批：{tool}',
        question: '等待你的回答',
        planReview: '计划待审核',
        workspace: '工作区：{folder}',
      },
      ru: {
        title: 'Уведомления на рабочем столе',
        description: 'Показывать уведомление браузера, когда сессия завершилась или ждёт вашего ответа. Работает, когда вкладка DSH в фоне или не в фокусе; при включении браузер запросит разрешение.',
        blocked: 'Уведомления заблокированы для этого сайта. Разрешите их в настройках браузера и попробуйте снова.',
        notGranted: 'Разрешение на уведомления не выдано. Разрешите уведомления для этого сайта, чтобы включить их.',
        unsupported: 'Этот браузер не поддерживает уведомления.',
        test: 'Отправить тестовое уведомление',
        testBody: 'Уведомления на рабочем столе работают.',
        session: 'Сессия DSH',
        finished: 'Сессия завершена',
        approval: 'Требуется подтверждение',
        approvalTool: 'Требуется подтверждение: {tool}',
        question: 'Агент ждёт вашего ответа',
        planReview: 'План готов к проверке',
        workspace: 'Папка: {folder}',
      },
    }

    const CSS = `
.dshn-row { display: flex; align-items: center; justify-content: space-between; gap: 24px; padding: 16px 0; border-bottom: 0.5px solid var(--dsw-alias-border-l2); }
.dshn-text { min-width: 0; }
.dshn-title { font-size: 14px; line-height: 20px; color: var(--dsw-alias-label-primary); }
.dshn-desc { margin-top: 4px; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.dshn-hint { margin-top: 4px; font-size: 12px; line-height: 18px; color: var(--dsw-alias-state-error-primary); }
.dshn-test { margin-top: 6px; padding: 0; border: 0; background: none; font: inherit; font-size: 12px; line-height: 18px; color: var(--dsw-alias-state-business-primary); cursor: pointer; }
.dshn-test:focus-visible { outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 2px; border-radius: 4px; }
.dshn-switch { box-sizing: border-box; position: relative; flex: 0 0 auto; width: 36px; height: 20px; padding: 2px; border: 0; border-radius: 999px; background: var(--dsw-alias-border-l3); cursor: pointer; }
.dshn-switch[aria-checked='true'] { background: var(--dsw-alias-brand-primary); }
.dshn-switch:disabled { cursor: default; opacity: 0.5; }
.dshn-switch:focus-visible { outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 2px; }
.dshn-thumb { display: block; width: 16px; height: 16px; border-radius: 50%; background: var(--dsw-alias-label-primary-foreground); transition: transform 0.12s ease; }
.dshn-switch[aria-checked='false'] .dshn-thumb { background: var(--dsw-alias-switch-thumb); }
.dshn-switch[aria-checked='true'] .dshn-thumb { transform: translateX(16px); }
@media (prefers-reduced-motion: reduce) { .dshn-thumb { transition: none; } }
`

    /** Live notifications by Session, so an answered request can be withdrawn. */
    const liveNotifications = new Map()
    /** Tokens detect a notification that was withdrawn while it was being shown. */
    const notificationTokens = new Map()
    let serviceWorkerPromise

    function serviceWorkerSupported() {
      return typeof navigator !== 'undefined'
        && 'serviceWorker' in navigator
        && typeof ServiceWorkerRegistration !== 'undefined'
        && typeof ServiceWorkerRegistration.prototype.showNotification === 'function'
    }

    function pageNotificationSupported() {
      return typeof window !== 'undefined' && 'Notification' in window
    }

    function supported() {
      return serviceWorkerSupported() || pageNotificationSupported()
    }

    function withTimeout(promise, milliseconds) {
      return new Promise((resolve, reject) => {
        const timer = window.setTimeout(() => { reject(new Error('notification operation timed out')) }, milliseconds)
        promise.then((value) => {
          window.clearTimeout(timer)
          resolve(value)
        }, (error) => {
          window.clearTimeout(timer)
          reject(error)
        })
      })
    }

    function ensureServiceWorker() {
      if (!serviceWorkerSupported()) return Promise.resolve(undefined)
      if (serviceWorkerPromise !== undefined) return serviceWorkerPromise
      serviceWorkerPromise = withTimeout(
        navigator.serviceWorker.register(SERVICE_WORKER_PATH, { scope: '/' })
          .then(() => navigator.serviceWorker.ready),
        4000,
      ).catch((error) => {
        serviceWorkerPromise = undefined
        throw error
      })
      return serviceWorkerPromise
    }

    function slotKey(sessionId, slot) {
      return String(sessionId) + ':' + slot
    }

    function tagFor(sessionId, slot) {
      return 'dsh-' + slot + '-' + String(sessionId)
    }

    function closeByTag(tag) {
      if (!serviceWorkerSupported() || serviceWorkerPromise === undefined) return
      serviceWorkerPromise
        .then((registration) => registration.getNotifications({ tag }))
        .then((notifications) => {
          for (const notification of notifications) {
            try { notification.close() } catch (_error) { /* already closed */ }
          }
        })
        .catch(() => { /* worker unavailable */ })
    }

    function closeLive(sessionId, slot, closeWorker = true) {
      const entry = liveNotifications.get(sessionId)
      if (entry) {
        const handle = entry[slot]
        delete entry[slot]
        if (handle && typeof handle.close === 'function') {
          try { handle.close() } catch (_error) { /* already closed */ }
        }
        if (!entry.done && !entry.input) liveNotifications.delete(sessionId)
      }
      notificationTokens.delete(slotKey(sessionId, slot))
      if (closeWorker) closeByTag(tagFor(sessionId, slot))
    }

    function closeSessionLive(sessionId) {
      closeLive(sessionId, 'done')
      closeLive(sessionId, 'input')
    }

    function closeAllLive() {
      for (const sessionId of [...liveNotifications.keys()]) closeSessionLive(sessionId)
    }

    function storageGet() {
      try { return window.localStorage.getItem(STORAGE_KEY) === '1' } catch (_error) { return false }
    }

    function storageSet(on) {
      try { window.localStorage.setItem(STORAGE_KEY, on ? '1' : '0') } catch (_error) { /* storage unavailable */ }
    }

    function permission() {
      if (!pageNotificationSupported()) return 'denied'
      try { return window.Notification.permission } catch (_error) { return 'denied' }
    }

    function enabled() {
      return supported() && permission() === 'granted' && storageGet()
    }

    function isMainSession(ctx, sessionId) {
      try {
        const info = ctx.sessions.retainInfo(sessionId).getSnapshot()
        return (info && info.retainedBy && (info.retainedBy.mainView || 0) > 0) || false
      } catch (_error) {
        return false
      }
    }

    function shouldNotify(ctx, sessionId) {
      try {
        if (document.visibilityState === 'hidden' || !document.hasFocus()) return true
      } catch (_error) { /* no document */ }
      return !isMainSession(ctx, sessionId)
    }

    /**
     * Show one notification and return its page-side handle, a marker for the
     * service-worker path, or undefined when neither delivery path works.
     */
    async function present(ctx, title, options, sessionId) {
      if (serviceWorkerSupported()) {
        try {
          const registration = await ensureServiceWorker()
          await withTimeout(registration.showNotification(title, {
            ...options,
            data: sessionId === undefined ? {} : { sessionId },
          }), 4000)
          return { serviceWorker: true }
        } catch (_error) { /* fall back to the page constructor */ }
      }
      if (pageNotificationSupported()) {
        try {
          const notification = new window.Notification(title, options)
          notification.onclick = () => {
            try { window.focus() } catch (_error) { /* focus refused */ }
            if (sessionId !== undefined) {
              try {
                const workspace = ctx.get('uiWorkspace')
                if (workspace && typeof workspace.openSession === 'function') workspace.openSession(sessionId)
              } catch (_error) { /* navigation unavailable */ }
            }
            try { notification.close() } catch (_error) { /* already closed */ }
          }
          return notification
        } catch (_error) { /* neither path works */ }
      }
      return undefined
    }

    function sessionRow(ctx, sessionId) {
      try { return ctx.sessions.list.getSnapshot().byId[sessionId] } catch (_error) { return undefined }
    }

    function folderName(cwd) {
      if (typeof cwd !== 'string') return ''
      const trimmed = cwd.replace(/[\\/]+$/, '')
      if (trimmed === '') return ''
      const index = Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\'))
      return index >= 0 ? trimmed.slice(index + 1) : trimmed
    }

    function readSummary(ctx, sessionId) {
      try {
        const binding = ctx.sessions.binding(sessionId)
        const value = binding && binding.session.projections.faceOf(SUMMARY_KEY).getSnapshot()
        if (typeof value === 'string' && value !== '') return value
      } catch (_error) { /* no retained binding */ }
      try {
        const snapshot = ctx.sessions.list.getSnapshot()
        const store = snapshot.projectionsBySession && snapshot.projectionsBySession[sessionId]
        const value = store && store.values && store.values[SUMMARY_KEY]
        if (typeof value === 'string' && value !== '') return value
      } catch (_error) { /* no projections */ }
      return ''
    }

    async function refreshSummary(ctx, sessionId) {
      if (typeof ctx.sessions.refreshProjections !== 'function') return ''
      try {
        await Promise.race([
          ctx.sessions.refreshProjections(sessionId),
          new Promise((resolve) => { window.setTimeout(resolve, 800) }),
        ])
      } catch (_error) { /* keep the current value */ }
      return readSummary(ctx, sessionId)
    }

    function trimDetail(value) {
      const text = String(value || '').replace(/\s+/g, ' ').trim()
      if (text === '') return ''
      return text.length > 180 ? text.slice(0, 179).trimEnd() + '…' : text
    }

    function approvalReason(ctx, interaction) {
      if (!interaction || interaction.displayReason === undefined) return ''
      try { return trimDetail(ctx.locale.resolveText(interaction.displayReason)) } catch (_error) { return '' }
    }

    async function notificationBody(ctx, sessionId, bodyKey, kind, t, interaction) {
      const row = sessionRow(ctx, sessionId)
      const folder = folderName(row && row.cwd)
      const lines = []
      if (kind === 'done') {
        let summary = readSummary(ctx, sessionId)
        if (summary === '') summary = await refreshSummary(ctx, sessionId)
        lines.push(summary === '' ? t('finished') : summary)
      } else if (interaction && interaction.kind === 'approval' && interaction.toolName) {
        lines.push(t('approvalTool', { tool: String(interaction.toolName) }))
        const reason = approvalReason(ctx, interaction)
        if (reason !== '') lines.push(reason)
      } else {
        lines.push(t(bodyKey))
      }
      if (folder !== '') lines.push(t('workspace', { folder }))
      return lines.join('\n')
    }

    function showNotification(ctx, sessionId, bodyKey, kind, sticky, interaction) {
      if (!enabled()) return
      const slot = kind === 'done' ? 'done' : 'input'
      const tag = tagFor(sessionId, slot)
      const key = slotKey(sessionId, slot)
      // The same tag replaces the previous worker notification; an explicit
      // close here could otherwise race the replacement.
      closeLive(sessionId, slot, false)
      const token = {}
      notificationTokens.set(key, token)
      const t = ctx.locale.bind(NS)
      const row = sessionRow(ctx, sessionId)
      let title = row && row.displayTitle ? String(row.displayTitle) : ''
      if (!title) title = t('session')
      void (async () => {
        const body = await notificationBody(ctx, sessionId, bodyKey, kind, t, interaction)
        if (notificationTokens.get(key) !== token) return
        const handle = await present(ctx, title, {
          body,
          tag,
          requireInteraction: sticky === true,
        }, sessionId)
        if (notificationTokens.get(key) !== token) {
          if (handle && typeof handle.close === 'function') {
            try { handle.close() } catch (_error) { /* already closed */ }
          } else if (handle && handle.serviceWorker) {
            closeByTag(tag)
          }
          return
        }
        notificationTokens.delete(key)
        if (handle === undefined) return
        const entry = liveNotifications.get(sessionId) || {}
        entry[slot] = handle
        liveNotifications.set(sessionId, entry)
      })().catch(() => {})
    }

    function startServiceWorker(ctx) {
      if (!serviceWorkerSupported()) return
      const attempt = () => { void ensureServiceWorker().catch(() => {}) }
      ctx.effect(() => {
        attempt()
        const retry = () => {
          if (serviceWorkerPromise === undefined) attempt()
        }
        window.addEventListener('focus', retry)
        document.addEventListener('visibilitychange', retry)
        return () => {
          window.removeEventListener('focus', retry)
          document.removeEventListener('visibilitychange', retry)
        }
      }, 'dsh-notifications: service worker')
    }

    function listenForServiceWorkerMessages(ctx) {
      if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
      const onMessage = (event) => {
        const data = event.data
        if (!data || data.type !== 'dsh-notifications:open' || data.sessionId === undefined) return
        try {
          const workspace = ctx.get('uiWorkspace')
          if (workspace && typeof workspace.openSession === 'function') workspace.openSession(data.sessionId)
        } catch (_error) { /* navigation unavailable */ }
      }
      ctx.effect(() => {
        navigator.serviceWorker.addEventListener('message', onMessage)
        return () => { navigator.serviceWorker.removeEventListener('message', onMessage) }
      }, 'dsh-notifications: notification clicks')
    }

    function startNotifier(ctx) {
      ctx.effect(() => {
        const source = ctx.uiSession.sessionStatus
        const previous = new Map()
        let seeded = false
        const sync = () => {
          let snapshot
          try { snapshot = source.getSnapshot() } catch (_error) { return }
          const next = new Map()
          for (const [sessionId, status] of snapshot) {
            next.set(sessionId, status)
            if (!seeded) continue
            const before = previous.get(sessionId)
            if (!before) continue
            let summary
            try { summary = ctx.sessions.list.getSnapshot().byId[sessionId] } catch (_error) { /* catalog unavailable */ }
            if (summary && summary.origin === 'subagent') continue
            const wasPending = before.pendingInteraction
            const pending = status.pendingInteraction
            if (wasPending && (!pending || String(pending.key) !== String(wasPending.key))) closeLive(sessionId, 'input')
            if (before.running === true && status.running === false && shouldNotify(ctx, sessionId)) {
              showNotification(ctx, sessionId, 'finished', 'done', false)
            }
            if (status.running === true && before.running === false) closeLive(sessionId, 'done')
            if (pending && (!wasPending || String(pending.key) !== String(wasPending.key))) {
              // Waiting for the user is actionable even when the approval card
              // is on screen: always raise it, not only for a hidden tab.
              const bodyKey = pending.kind === 'approval'
                ? 'approval'
                : pending.kind === 'plan-review' ? 'planReview' : 'question'
              showNotification(ctx, sessionId, bodyKey, 'input', true, pending)
            }
          }
          for (const sessionId of previous.keys()) {
            if (!next.has(sessionId)) closeSessionLive(sessionId)
          }
          previous.clear()
          for (const [sessionId, status] of next) previous.set(sessionId, status)
          seeded = true
        }
        const off = source.subscribe(sync)
        sync()
        return () => {
          off()
          closeAllLive()
        }
      }, 'dsh-notifications: session status')
    }

    function readRowState() {
      if (!supported()) return 'unsupported'
      if (permission() === 'denied') return 'blocked'
      return enabled() ? 'on' : 'off'
    }

    function apply(ctx) {
      const bound = ctx.locale.bind(NS)

      for (const locale of Object.keys(DICTS)) {
        ctx.effect(() => ctx.locale.register(NS, locale, DICTS[locale]), 'dsh-notifications: locale ' + locale)
      }

      // Register the delivery worker early so the first notification does not
      // wait for activation; a failed attempt retries on focus or delivery.
      startServiceWorker(ctx)

      function NotificationsRow(props) {
        const t = props.t || bound
        const [state, setState] = React.useState(readRowState)
        const [busy, setBusy] = React.useState(false)
        const [failure, setFailure] = React.useState('')
        const uid = String(useId()).replace(/[^a-zA-Z0-9_-]/g, '') || 'dsh'

        React.useEffect(() => {
          const recheck = () => {
            setState(readRowState())
            if (permission() === 'granted') setFailure('')
          }
          window.addEventListener('focus', recheck)
          document.addEventListener('visibilitychange', recheck)
          return () => {
            window.removeEventListener('focus', recheck)
            document.removeEventListener('visibilitychange', recheck)
          }
        }, [])

        const toggle = () => {
          if (busy) return
          if (state === 'on') {
            storageSet(false)
            closeAllLive()
            setFailure('')
            setState(readRowState())
            return
          }
          if (state === 'unsupported') {
            setFailure(t('unsupported'))
            return
          }
          if (state === 'blocked') {
            if (permission() === 'granted') {
              storageSet(true)
              setFailure('')
              setState(readRowState())
              return
            }
            setFailure(t('blocked'))
            return
          }
          if (permission() === 'granted') {
            storageSet(true)
            setFailure('')
            setState(readRowState())
            return
          }
          if (!pageNotificationSupported() || typeof window.Notification.requestPermission !== 'function') {
            setFailure(t('unsupported'))
            return
          }
          let settled = false
          const done = (result) => {
            if (settled) return
            settled = true
            setBusy(false)
            if (result === 'granted') {
              storageSet(true)
              setFailure('')
            } else {
              setFailure(t(result === 'denied' ? 'blocked' : 'notGranted'))
            }
            setState(readRowState())
          }
          setBusy(true)
          let request
          try {
            request = window.Notification.requestPermission(done)
          } catch (_error) {
            setBusy(false)
            setFailure(t('blocked'))
            setState(readRowState())
            return
          }
          if (request && typeof request.then === 'function') {
            request.then(done, () => { done(permission()) })
          }
        }

        const sendTest = () => {
          void present(ctx, t('title'), { body: t('testBody'), tag: 'dsh-notifications-test' }, undefined)
            .then((handle) => {
              if (handle === undefined) setFailure(permission() === 'denied' ? t('blocked') : t('unsupported'))
              else setFailure('')
            })
        }

        const on = state === 'on'
        const hint = state === 'blocked'
          ? t('blocked')
          : state === 'unsupported' ? t('unsupported') : failure
        const describedBy = 'dshn-desc-' + uid + (hint ? ' dshn-hint-' + uid : '')

        return h('div', { className: 'dshn-row' },
          h('div', { className: 'dshn-text' },
            h('div', { className: 'dshn-title' }, t('title')),
            h('div', { className: 'dshn-desc', id: 'dshn-desc-' + uid }, t('description')),
            hint ? h('div', { className: 'dshn-hint', id: 'dshn-hint-' + uid, role: 'alert' }, hint) : null,
            on ? h('button', { type: 'button', className: 'dshn-test', onClick: sendTest }, t('test')) : null,
          ),
          h('button', {
            type: 'button',
            role: 'switch',
            className: 'dshn-switch',
            'aria-checked': on,
            'aria-label': t('title'),
            'aria-describedby': describedBy,
            disabled: state === 'unsupported' || busy,
            onClick: toggle,
          }, h('span', { className: 'dshn-thumb', 'aria-hidden': 'true' })),
          h('style', null, CSS),
        )
      }

      listenForServiceWorkerMessages(ctx)
      startNotifier(ctx)

      ctx.slots.inject('settings.general.item', () => ctx.slots.register({
        name: 'settings.general.item',
        id: 'dsh-notifications',
        order: 35,
        locale: NS,
      }, NotificationsRow))
    }

    return {
      inject: ['slots', 'sessions', 'uiSession', 'locale'],
      apply,
    }
  },
})
