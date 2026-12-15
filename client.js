/**
 * Browser half of the desktop notifications bundle.
 *
 * - Settings > General row: permission, master switch, event categories,
 *   quiet hours, sound, long-running reminder, and a test notification.
 * - Background notifiers: finished sessions, waiting for action, errors,
 *   scheduled deliveries, background jobs, subagents, plugin operations, and
 *   long-running sessions.
 * - Delivery prefers a service worker (required by Chrome on Android); the page
 *   Notification constructor remains the fallback.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-notifications',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const useId = typeof React.useId === 'function' ? React.useId : () => 'dsh'

    const NS = 'dsh.notifications'
    const STORAGE_KEY = 'dsh.notifications.enabled'
    const CONFIG_KEY = 'dsh.notifications.config'
    const SERVICE_WORKER_PATH = '/dsh-notifications-worker.js'
    const SUMMARY_KEY = 'dsh-notifications-summary'
    const PLUGIN_EVENTS_PATH = '/dsh-notifications-events'
    const CLIENT_ID_KEY = 'dsh.notifications.client-id'

    const CATEGORY_KEYS = ['finished', 'waiting', 'errors', 'schedule', 'jobs', 'subagents', 'plugins', 'longRunning']
    const CATEGORY_LABELS = {
      finished: 'catFinished',
      waiting: 'catWaiting',
      errors: 'catErrors',
      schedule: 'catSchedule',
      jobs: 'catJobs',
      subagents: 'catSubagents',
      plugins: 'catPlugins',
      longRunning: 'catLongRunning',
    }

    const DICTS = {
      en: {
        title: 'Desktop notifications',
        description: 'Notify about finished sessions, waiting for action, errors, scheduled tasks, jobs, subagents, plugins, and long-running work. In-page alerts need the DSH tab open; optional background push in More settings can alert you after the tab is closed. Your browser asks for permission when you turn this on.',
        blocked: 'Notifications are blocked for this site. Allow them in your browser settings, then try again.',
        notGranted: 'Notification permission was not granted. Allow notifications for this site to turn this on.',
        unsupported: 'This browser does not support notifications.',
        test: 'Send a test notification',
        testBody: 'Desktop notifications are working.',
        allow: 'Allow once',
        reject: 'Reject',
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
        moreSettings: 'More settings',
        fewerSettings: 'Fewer settings',
        categoriesTitle: 'Notify me about',
        catFinished: 'Finished sessions',
        catWaiting: 'Waiting for action',
        catErrors: 'Errors',
        catSchedule: 'Scheduled tasks',
        catJobs: 'Background jobs',
        catSubagents: 'Subagents',
        catPlugins: 'Plugins',
        catLongRunning: 'Long-running sessions',
        sound: 'Sound',
        quietHours: 'Quiet hours',
        quietFrom: 'From',
        quietTo: 'To',
        quietNote: 'Waiting-for-action and error alerts still appear during quiet hours.',
        longRunningAfter: 'Repeat reminder every',
        minutes: 'min',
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
        deliveryTitle: 'Delivery',
        defaultsNote: 'All categories are enabled by default.',
        quietActive: 'Quiet hours: {start}–{end}',
        quietInvalid: 'Start and end must differ.',
        longRunningNote: 'First reminder after N minutes, then every N minutes while the session keeps running; 0 or blank disables them.',
        deliveryNote: 'In-page: Waiting-for-action, error, and scheduled-task alerts appear even while DSH is focused. Finished sessions also notify when another session is open; jobs, subagents, plugins, and long-running reminders notify only while DSH is hidden or unfocused.',
        testFailed: 'Could not show the test notification. Check your browser notification settings and try again.',
        pushTitle: 'Push when DSH is closed',
        pushGroup: 'Background push',
        pushNote: 'Sends alerts in this browser through the push service when no DSH window is open. Requires HTTPS and browser push support; muted while desktop notifications are off. Open DSH to answer approvals.',
        pushUnsupported: 'This browser or page cannot use background push. It requires HTTPS and browser push support.',
        pushFailed: 'Could not enable background push. Try again.',
        pushHostUnavailable: 'Background push is not available on this Host. Make sure the plugin is installed with its dependencies and the Host is running, then reload it.',
        pushStatusOn: 'Background push: on for this browser',
        pushStatusMuted: 'Background push: muted — desktop notifications are off',
        pushStatusBlocked: 'Background push: muted — notifications are blocked for this site',
        testPush: 'Send a test push',
        pushTestHint: 'The test push appears even while this tab is open.',
        pushSent: 'Test push sent. If it does not appear, check notification permissions for this site.',
        pushTestFailed: 'Could not send a test push. If it keeps failing, turn background push off and on again.',
        pushTestUnknown: 'This browser is not registered for background push. Turn it off and on again, then retry the test.',
      },
      zh: {
        title: '桌面通知',
        description: '会话完成、等待操作、错误、定时任务、后台任务、子代理、插件和长时间运行时通知。页面内通知需要 DSH 标签页保持打开；可在“更多设置”中开启可选的后台推送，在标签页关闭后继续提醒。开启时浏览器会请求通知权限。',
        blocked: '此站点已被禁止发送通知。请在浏览器设置中允许通知后重试。',
        notGranted: '未获得通知权限。请允许此站点发送通知后再开启。',
        unsupported: '此浏览器不支持通知。',
        test: '发送测试通知',
        testBody: '桌面通知工作正常。',
        allow: '允许一次',
        reject: '拒绝',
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
        moreSettings: '更多设置',
        fewerSettings: '收起设置',
        categoriesTitle: '通知事件',
        catFinished: '会话完成',
        catWaiting: '等待操作',
        catErrors: '错误',
        catSchedule: '定时任务',
        catJobs: '后台任务',
        catSubagents: '子代理',
        catPlugins: '插件',
        catLongRunning: '长时间会话',
        sound: '声音',
        quietHours: '免打扰时段',
        quietFrom: '从',
        quietTo: '到',
        quietNote: '免打扰时段内，等待操作和错误仍会通知。',
        longRunningAfter: '每隔以下时间重复提醒',
        minutes: '分钟',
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
        deliveryTitle: '送达',
        defaultsNote: '默认开启所有类别。',
        quietActive: '免打扰时段：{start}–{end}',
        quietInvalid: '开始和结束时间不能相同。',
        longRunningNote: '首次在 N 分钟后提醒，之后会话持续运行时每隔 N 分钟重复提醒；0 或留空表示关闭。',
        deliveryNote: '页面内：等待操作、错误和定时任务在 DSH 聚焦时也会通知。会话完成在查看其他会话时也会通知；后台任务、子代理、插件和长时间运行提醒仅在 DSH 标签页隐藏或未聚焦时通知。',
        testFailed: '无法显示测试通知。请检查浏览器通知设置后重试。',
        pushTitle: 'DSH 关闭时推送',
        pushGroup: '后台推送',
        pushNote: '当此浏览器中没有打开的 DSH 窗口时，通过推送服务发送通知。需要 HTTPS 和浏览器推送支持；桌面通知关闭时保持静音。收到需要审批的推送后，请打开 DSH 处理。',
        pushUnsupported: '此浏览器或页面无法使用后台推送。需要 HTTPS 和浏览器推送支持。',
        pushFailed: '无法启用后台推送。请重试。',
        pushHostUnavailable: '此 DSH Host 不支持后台推送。请确保插件及其依赖已安装、Host 正在运行，然后重新加载。',
        pushStatusOn: '后台推送：已为此浏览器开启',
        pushStatusMuted: '后台推送：已静音 — 桌面通知已关闭',
        pushStatusBlocked: '后台推送：已静音 — 此站点的通知已被阻止',
        testPush: '发送测试推送',
        pushTestHint: '即使此标签页打开，测试推送也会显示。',
        pushSent: '测试推送已发送。如果未显示，请检查此站点的通知权限。',
        pushTestFailed: '无法发送测试推送。如果一直失败，请关闭并重新开启后台推送。',
        pushTestUnknown: '此浏览器尚未注册后台推送。请关闭并重新开启后台推送，然后重试测试。',
      },
      ru: {
        title: 'Уведомления на рабочем столе',
        description: 'Уведомлять о завершённых сессиях, ожидании действия, ошибках, задачах по расписанию, фоновых заданиях, субагентах, плагинах и долгих сессиях. Уведомления на странице требуют открытой вкладки DSH; дополнительный фоновый push в дополнительных настройках может присылать оповещения после её закрытия. При включении браузер запросит разрешение.',
        blocked: 'Уведомления заблокированы для этого сайта. Разрешите их в настройках браузера и попробуйте снова.',
        notGranted: 'Разрешение на уведомления не выдано. Разрешите уведомления для этого сайта, чтобы включить их.',
        unsupported: 'Этот браузер не поддерживает уведомления.',
        test: 'Отправить тестовое уведомление',
        testBody: 'Уведомления на рабочем столе работают.',
        allow: 'Разрешить один раз',
        reject: 'Отклонить',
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
        moreSettings: 'Дополнительные настройки',
        fewerSettings: 'Свернуть настройки',
        categoriesTitle: 'Уведомлять о',
        catFinished: 'Завершённые сессии',
        catWaiting: 'Ожидание действия',
        catErrors: 'Ошибки',
        catSchedule: 'Задачи по расписанию',
        catJobs: 'Фоновые задания',
        catSubagents: 'Субагенты',
        catPlugins: 'Плагины',
        catLongRunning: 'Долгие сессии',
        sound: 'Звук',
        quietHours: 'Тихие часы',
        quietFrom: 'С',
        quietTo: 'До',
        quietNote: 'Ожидание действия и ошибки приходят даже в тихие часы.',
        longRunningAfter: 'Повторять напоминание каждые',
        minutes: 'мин',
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
        deliveryTitle: 'Доставка',
        defaultsNote: 'По умолчанию включены все категории.',
        quietActive: 'Тихие часы: {start}–{end}',
        quietInvalid: 'Начало и конец должны отличаться.',
        longRunningNote: 'Первое напоминание через N минут, затем каждые N минут, пока сессия выполняется; 0 или пусто — отключить.',
        deliveryNote: 'На странице: ожидание действия, ошибки и задачи по расписанию приходят даже в активном DSH. Завершённые сессии также приходят, когда открыта другая сессия; фоновые задания, субагенты, плагины и долгие сессии — только когда вкладка скрыта или не в фокусе.',
        testFailed: 'Не удалось показать тестовое уведомление. Проверьте настройки уведомлений в браузере и попробуйте снова.',
        pushTitle: 'Push при закрытом DSH',
        pushGroup: 'Фоновый push',
        pushNote: 'Отправляет уведомления в этом браузере через push-сервис, когда не открыто ни одного окна DSH. Требуются HTTPS и поддержка push браузером; при выключенных уведомлениях на рабочем столе push приостанавливается. Чтобы ответить на запрос подтверждения, откройте DSH.',
        pushUnsupported: 'Этот браузер или страница не поддерживают фоновый push. Нужны HTTPS и поддержка push.',
        pushFailed: 'Не удалось включить фоновый push. Попробуйте снова.',
        pushHostUnavailable: 'Фоновый push недоступен на этом DSH Host. Убедитесь, что плагин установлен со своими зависимостями и Host запущен, затем перезагрузите его.',
        pushStatusOn: 'Фоновый push: включён для этого браузера',
        pushStatusMuted: 'Фоновый push: приостановлен — уведомления на рабочем столе выключены',
        pushStatusBlocked: 'Фоновый push: приостановлен — уведомления для этого сайта заблокированы',
        testPush: 'Отправить тестовый push',
        pushTestHint: 'Тестовый push появится, даже если эта вкладка открыта.',
        pushSent: 'Тестовый push отправлен. Если он не появился, проверьте разрешения на уведомления для этого сайта.',
        pushTestFailed: 'Не удалось отправить тестовый push. Если ошибка повторяется, выключите и снова включите фоновый push.',
        pushTestUnknown: 'Этот браузер не зарегистрирован для фонового push. Выключите и снова включите его, затем повторите тест.',
      },
    }

    const CSS = `
.dshn-row { display: flex; flex-direction: column; padding: 16px 0; border-bottom: 0.5px solid var(--dsw-alias-border-l2); }
.dshn-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 24px; }
.dshn-text { flex: 1 1 auto; min-width: 0; }
.dshn-title { font-size: 14px; line-height: 20px; color: var(--dsw-alias-label-primary); }
.dshn-desc { margin-top: 4px; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.dshn-hint { margin-top: 4px; font-size: 12px; line-height: 18px; color: var(--dsw-alias-state-error-primary); }
.dshn-actions { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-top: 6px; }
.dshn-test { padding: 0; border: 0; background: none; font: inherit; font-size: 12px; line-height: 18px; color: var(--dsw-alias-state-business-primary); cursor: pointer; }
.dshn-test:focus-visible { outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 2px; border-radius: 4px; }
.dshn-test:disabled { opacity: 0.5; cursor: default; }
.dshn-details { margin-top: 12px; padding-top: 10px; border-top: 0.5px solid var(--dsw-alias-border-l2); display: flex; flex-direction: column; gap: 10px; }
.dshn-group-label { font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.dshn-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 8px 20px; }
.dshn-option { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-width: 0; }
.dshn-option-label { font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-primary); }
.dshn-control-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.dshn-inline { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.dshn-time, .dshn-number { box-sizing: border-box; height: 32px; padding: 0 8px; border: 0.5px solid var(--dsw-alias-border-l3); border-radius: var(--dsw-radius-md); background: var(--dsw-alias-bg-module-platform); color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; color-scheme: light; }
body[data-ds-dark-theme] .dshn-time, body[data-ds-dark-theme] .dshn-number { color-scheme: dark; }
.dshn-time:disabled, .dshn-number:disabled { opacity: 0.5; }
.dshn-number { width: 64px; }
.dshn-note { font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.dshn-switch { box-sizing: border-box; position: relative; flex: 0 0 auto; width: 36px; height: 20px; padding: 2px; border: 0; border-radius: 999px; background: var(--dsw-alias-border-l3); cursor: pointer; }
.dshn-switch[aria-checked='true'] { background: var(--dsw-alias-brand-primary); }
.dshn-switch:disabled { cursor: default; opacity: 0.5; }
.dshn-switch:focus-visible { outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 2px; }
.dshn-switch::before { content: ''; position: absolute; inset: -2px; }
.dshn-thumb { display: block; width: 16px; height: 16px; border-radius: 50%; background: var(--dsw-alias-label-primary-foreground); transition: transform 0.12s ease; }
.dshn-switch[aria-checked='false'] .dshn-thumb { background: var(--dsw-alias-switch-thumb); }
.dshn-switch[aria-checked='true'] .dshn-thumb { transform: translateX(16px); }
@media (prefers-reduced-motion: reduce) { .dshn-thumb { transition: none; } }
`

    // ---- per-browser configuration ----------------------------------------
    function isClock(value) {
      return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
    }

    function sanitizeConfig(raw) {
      const value = raw && typeof raw === 'object' ? raw : {}
      const categories = {}
      for (const key of CATEGORY_KEYS) {
        categories[key] = value.categories && typeof value.categories[key] === 'boolean'
          ? value.categories[key]
          : true
      }
      return {
        categories,
        sound: typeof value.sound === 'boolean' ? value.sound : true,
        quietEnabled: typeof value.quietEnabled === 'boolean' ? value.quietEnabled : false,
        quietStart: isClock(value.quietStart) ? value.quietStart : '22:00',
        quietEnd: isClock(value.quietEnd) ? value.quietEnd : '07:00',
        longRunningMinutes: typeof value.longRunningMinutes === 'number' && Number.isFinite(value.longRunningMinutes)
          ? Math.min(1440, Math.max(0, Math.round(value.longRunningMinutes)))
          : 10,
        pushEnabled: value.pushEnabled === true,
      }
    }

    function readConfig() {
      try {
        const raw = window.localStorage.getItem(CONFIG_KEY)
        return sanitizeConfig(raw === null ? undefined : JSON.parse(raw))
      } catch (_error) {
        return sanitizeConfig(undefined)
      }
    }

    let currentConfig = readConfig()
    const configListeners = new Set()

    function getConfig() { return currentConfig }

    function subscribeConfig(listener) {
      configListeners.add(listener)
      return () => { configListeners.delete(listener) }
    }

    function notifyConfigChanged() {
      for (const listener of [...configListeners]) {
        try { listener() } catch (_error) { /* listener failure stays local */ }
      }
    }

    function updateConfig(next) {
      currentConfig = sanitizeConfig(next)
      try { window.localStorage.setItem(CONFIG_KEY, JSON.stringify(currentConfig)) } catch (_error) { /* storage unavailable */ }
      notifyConfigChanged()
    }

    function categoryEnabled(name) { return currentConfig.categories[name] !== false }

    function minutesOfDay(value) {
      if (!isClock(value)) return -1
      const [hours, minutes] = value.split(':')
      return Number(hours) * 60 + Number(minutes)
    }

    function inQuietHours() {
      if (!currentConfig.quietEnabled) return false
      const start = minutesOfDay(currentConfig.quietStart)
      const end = minutesOfDay(currentConfig.quietEnd)
      if (start < 0 || end < 0 || start === end) return false
      const now = new Date()
      const current = now.getHours() * 60 + now.getMinutes()
      return start < end ? current >= start && current < end : current >= start || current < end
    }

    // ---- delivery support --------------------------------------------------
    let serviceWorkerPromise
    const liveNotifications = new Map()
    const notificationTokens = new Map()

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

    function storageGet() {
      try { return window.localStorage.getItem(STORAGE_KEY) === '1' } catch (_error) { return false }
    }

    function storageSet(on) {
      try { window.localStorage.setItem(STORAGE_KEY, on ? '1' : '0') } catch (_error) { /* storage unavailable */ }
    }

    let fallbackClientId = ''

    function randomClientId() {
      try {
        if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
      } catch (_error) { /* random UUID unavailable */ }
      return 'dsh-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12)
    }

    function getClientId() {
      try {
        const existing = window.localStorage.getItem(CLIENT_ID_KEY)
        if (existing !== null && existing !== '') return existing
      } catch (_error) { /* storage unavailable */ }
      if (fallbackClientId === '') fallbackClientId = randomClientId()
      try { window.localStorage.setItem(CLIENT_ID_KEY, fallbackClientId) } catch (_error) { /* storage unavailable */ }
      return fallbackClientId
    }

    function permission() {
      if (!pageNotificationSupported()) return 'denied'
      try { return window.Notification.permission } catch (_error) { return 'denied' }
    }

    function enabled() {
      return supported() && permission() === 'granted' && storageGet()
    }

    function isAway() {
      try { return document.visibilityState === 'hidden' || !document.hasFocus() } catch (_error) { return false }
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
      return isAway() || !isMainSession(ctx, sessionId)
    }

    function quietApplies(category) {
      return category !== 'waiting' && category !== 'errors'
    }

    function canDeliver(ctx, category, when, sessionId) {
      if (!enabled()) return false
      if (!categoryEnabled(category)) return false
      if (quietApplies(category) && inQuietHours()) return false
      if (when === 'away') return isAway()
      if (when === 'context') return sessionId === undefined ? false : shouldNotify(ctx, sessionId)
      return true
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

    function closeTag(tag, closeWorker = true) {
      const handle = liveNotifications.get(tag)
      liveNotifications.delete(tag)
      if (handle && typeof handle.close === 'function') {
        try { handle.close() } catch (_error) { /* already closed */ }
      }
      notificationTokens.delete(tag)
      if (closeWorker) closeByTag(tag)
    }

    function closeSessionTags(sessionId) {
      for (const slot of ['done', 'input', 'error', 'subagent', 'running']) closeTag(tagFor(sessionId, slot))
    }

    function closeAllLive() {
      const tags = new Set([...liveNotifications.keys(), ...notificationTokens.keys()])
      for (const tag of tags) closeTag(tag)
    }

    function openSession(ctx, sessionId) {
      try {
        const workspace = ctx.get('uiWorkspace')
        if (workspace && typeof workspace.openSession === 'function') workspace.openSession(sessionId)
      } catch (_error) { /* navigation unavailable */ }
    }

    function openSessionFromPush(ctx) {
      let sessionId
      try {
        const url = new URL(window.location.href)
        sessionId = url.searchParams.get('dsh-notifications-session')
        if (sessionId === null || sessionId === '') return
        url.searchParams.delete('dsh-notifications-session')
        window.history.replaceState(null, '', url.pathname + url.search + url.hash)
      } catch (_error) {
        return
      }
      let attempts = 0
      let disposed = false
      let timer
      const attempt = () => {
        if (disposed) return
        try {
          const workspace = ctx.get('uiWorkspace')
          if (workspace && typeof workspace.openSession === 'function') {
            workspace.openSession(sessionId)
            return
          }
        } catch (_error) { /* workspace not ready */ }
        attempts += 1
        if (attempts < 80) timer = window.setTimeout(attempt, 250)
      }
      ctx.effect(() => {
        attempt()
        return () => {
          disposed = true
          if (timer !== undefined) window.clearTimeout(timer)
        }
      }, 'dsh-notifications: open session from push')
    }

    /**
     * Show one notification and return its page-side handle, a marker for the
     * service-worker path, or undefined when neither delivery path works.
     */
    async function present(ctx, title, options, sessionId, data) {
      const payload = { ...(data || {}) }
      if (sessionId !== undefined) payload.sessionId = sessionId
      const notificationOptions = { ...options, silent: currentConfig.sound === false }
      if (serviceWorkerSupported()) {
        try {
          const registration = await ensureServiceWorker()
          await withTimeout(registration.showNotification(title, {
            ...notificationOptions,
            data: payload,
          }), 4000)
          return { serviceWorker: true }
        } catch (_error) { /* fall back to the page constructor */ }
      }
      if (pageNotificationSupported()) {
        try {
          const pageOptions = { ...notificationOptions }
          delete pageOptions.actions
          const notification = new window.Notification(title, pageOptions)
          notification.onclick = () => {
            try { window.focus() } catch (_error) { /* focus refused */ }
            if (sessionId !== undefined) openSession(ctx, sessionId)
            try { notification.close() } catch (_error) { /* already closed */ }
          }
          return notification
        } catch (_error) { /* neither path works */ }
      }
      return undefined
    }

    // ---- session helpers ---------------------------------------------------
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

    // ---- notification composition -----------------------------------------
    async function notify(ctx, spec) {
      if (!canDeliver(ctx, spec.category, spec.when, spec.sessionId)) return
      const t = ctx.locale.bind(NS)
      const sessionId = spec.sessionId
      const row = sessionId === undefined ? undefined : sessionRow(ctx, sessionId)
      let title = spec.title
      if (!title) title = row && row.displayTitle ? String(row.displayTitle) : t('session')
      const lines = []
      for (const line of spec.lines || []) {
        if (typeof line === 'string' && line.trim() !== '') lines.push(line)
      }
      if (spec.includeWorkspace !== false && sessionId !== undefined) {
        const folder = folderName(row && row.cwd)
        if (folder !== '') lines.push(t('workspace', { folder }))
      }
      const tag = spec.tag
      const token = {}
      closeTag(tag, false)
      notificationTokens.set(tag, token)
      const handle = await present(ctx, title, {
        body: lines.join('\n'),
        tag,
        requireInteraction: spec.sticky === true,
        actions: spec.actions,
      }, sessionId, spec.data)
      if (notificationTokens.get(tag) !== token) {
        if (handle && typeof handle.close === 'function') {
          try { handle.close() } catch (_error) { /* already closed */ }
        } else if (handle && handle.serviceWorker) {
          closeByTag(tag)
        }
        return
      }
      notificationTokens.delete(tag)
      if (handle === undefined) return
      liveNotifications.set(tag, handle)
    }

    async function reportFinished(ctx, sessionId, subagent) {
      const category = subagent ? 'subagents' : 'finished'
      const when = subagent ? 'away' : 'context'
      if (!canDeliver(ctx, category, when, sessionId)) return
      const t = ctx.locale.bind(NS)
      let summary = readSummary(ctx, sessionId)
      if (summary === '') summary = await refreshSummary(ctx, sessionId)
      const lines = subagent ? [t('subagentFinished')] : []
      if (summary !== '') lines.push(summary)
      if (lines.length === 0) lines.push(t('finished'))
      await notify(ctx, {
        category,
        when,
        sessionId,
        tag: tagFor(sessionId, subagent ? 'subagent' : 'done'),
        lines,
        data: {},
      })
    }

    function reportWaiting(ctx, sessionId, pending) {
      if (!canDeliver(ctx, 'waiting', 'always', sessionId)) return
      const t = ctx.locale.bind(NS)
      const lines = []
      let actions
      if (pending.kind === 'approval') {
        lines.push(pending.toolName ? t('approvalTool', { tool: String(pending.toolName) }) : t('approval'))
        const reason = approvalReason(ctx, pending)
        if (reason !== '') lines.push(reason)
        if (typeof pending.answer === 'function') {
          actions = [
            { action: 'allow', title: t('allow') },
            { action: 'reject', title: t('reject') },
          ]
        }
      } else {
        lines.push(t(pending.kind === 'plan-review' ? 'planReview' : pending.kind === 'question' ? 'question' : 'approval'))
        const first = Array.isArray(pending.questions) ? pending.questions[0] : undefined
        if (first && typeof first.question === 'string') {
          const excerpt = trimDetail(first.question)
          if (excerpt !== '') lines.push(excerpt)
        }
      }
      void notify(ctx, {
        category: 'waiting',
        when: 'always',
        sessionId,
        tag: tagFor(sessionId, 'input'),
        lines,
        sticky: true,
        actions,
        data: pending.kind === 'approval' ? { requestKey: pending.key } : {},
      })
    }

    // ---- session status notifier ------------------------------------------
    function startSessionNotifier(ctx) {
      ctx.effect(() => {
        const source = ctx.uiSession.sessionStatus
        const previous = new Map()
        const runningSince = new Map()
        const lastReminderAt = new Map()
        const timers = new Map()
        let seeded = false
        let disposed = false

        const clearTimer = (sessionId) => {
          const timer = timers.get(sessionId)
          if (timer !== undefined) {
            window.clearTimeout(timer)
            timers.delete(sessionId)
          }
        }

        const scheduleLongRunning = (sessionId) => {
          clearTimer(sessionId)
          const minutes = currentConfig.longRunningMinutes
          if (!Number.isFinite(minutes) || minutes <= 0 || !categoryEnabled('longRunning')) return
          const started = runningSince.get(sessionId) || Date.now()
          const previousReminder = lastReminderAt.get(sessionId)
          const base = previousReminder !== undefined && previousReminder > 0 ? previousReminder : started
          const due = base + Math.max(1, Math.round(minutes)) * 60000
          const delay = Math.max(0, due - Date.now())
          const timer = window.setTimeout(() => {
            timers.delete(sessionId)
            if (disposed) return
            let status
            try { status = source.getSnapshot().get(sessionId) } catch (_error) { return }
            if (!status || status.running !== true) return
            lastReminderAt.set(sessionId, Date.now())
            if (canDeliver(ctx, 'longRunning', 'away', sessionId)) {
              const t = ctx.locale.bind(NS)
              const elapsed = Math.max(1, Math.round((Date.now() - started) / 60000))
              void notify(ctx, {
                category: 'longRunning',
                when: 'away',
                sessionId,
                tag: tagFor(sessionId, 'running'),
                lines: [t('stillRunning'), t('runningFor', { minutes: elapsed })],
                data: {},
              })
            }
            scheduleLongRunning(sessionId)
          }, delay)
          timers.set(sessionId, timer)
        }

        let lastLongRunningMinutes = currentConfig.longRunningMinutes
        let lastLongRunningEnabled = categoryEnabled('longRunning')
        const offConfig = subscribeConfig(() => {
          const minutes = currentConfig.longRunningMinutes
          const enabled = categoryEnabled('longRunning')
          if (minutes === lastLongRunningMinutes && enabled === lastLongRunningEnabled) return
          lastLongRunningMinutes = minutes
          lastLongRunningEnabled = enabled
          for (const sessionId of runningSince.keys()) scheduleLongRunning(sessionId)
        })

        const sync = () => {
          let snapshot
          try { snapshot = source.getSnapshot() } catch (_error) { return }
          const next = new Map()
          for (const [sessionId, status] of snapshot) {
            next.set(sessionId, status)
            const row = sessionRow(ctx, sessionId)
            const subagent = !!(row && row.origin === 'subagent')
            const rowStart = row && typeof row.updatedAt === 'number' && row.updatedAt > 0 && row.updatedAt <= Date.now()
              ? row.updatedAt
              : Date.now()
            if (!seeded) {
              if (status.running === true) {
                runningSince.set(sessionId, rowStart)
                scheduleLongRunning(sessionId)
              }
              continue
            }
            const before = previous.get(sessionId)
            if (!before) {
              if (status.running === true) {
                runningSince.set(sessionId, rowStart)
                scheduleLongRunning(sessionId)
              }
              if (status.pendingInteraction) reportWaiting(ctx, sessionId, status.pendingInteraction)
              continue
            }
            const wasPending = before.pendingInteraction
            const pending = status.pendingInteraction
            if (wasPending && !pending) closeTag(tagFor(sessionId, 'input'))
            if (before.running === true && status.running === false) {
              void reportFinished(ctx, sessionId, subagent)
              clearTimer(sessionId)
              runningSince.delete(sessionId)
              lastReminderAt.delete(sessionId)
              closeTag(tagFor(sessionId, 'running'))
            }
            if (status.running === true && before.running === false) {
              closeTag(tagFor(sessionId, 'done'))
              closeTag(tagFor(sessionId, 'subagent'))
              closeTag(tagFor(sessionId, 'error'))
              closeTag(tagFor(sessionId, 'running'))
              runningSince.set(sessionId, Date.now())
              lastReminderAt.delete(sessionId)
              scheduleLongRunning(sessionId)
            }
            if (pending && (!wasPending || String(pending.key) !== String(wasPending.key))) {
              reportWaiting(ctx, sessionId, pending)
            }
          }
          for (const sessionId of previous.keys()) {
            if (!next.has(sessionId)) {
              closeSessionTags(sessionId)
              clearTimer(sessionId)
              runningSince.delete(sessionId)
              lastReminderAt.delete(sessionId)
            }
          }
          previous.clear()
          for (const [sessionId, status] of next) previous.set(sessionId, status)
          seeded = true
        }

        const off = source.subscribe(sync)
        sync()
        return () => {
          disposed = true
          off()
          offConfig()
          for (const timer of timers.values()) window.clearTimeout(timer)
          timers.clear()
          closeAllLive()
        }
      }, 'dsh-notifications: session status')
    }

    // ---- errors ------------------------------------------------------------
    function startErrorNotifier(ctx) {
      if (!ctx.remote || typeof ctx.remote.$on !== 'function') return
      try {
        ctx.remote.$on('api-session/error', (sessionId, message) => {
          if (!canDeliver(ctx, 'errors', 'always', sessionId)) return
          const t = ctx.locale.bind(NS)
          void notify(ctx, {
            category: 'errors',
            when: 'always',
            sessionId,
            tag: tagFor(sessionId, 'error'),
            lines: [t('error'), trimDetail(message)],
            data: {},
          })
        })
      } catch (_error) { /* event not available */ }
    }

    // ---- scheduled task deliveries ----------------------------------------
    function startScheduleNotifier(ctx) {
      if (!ctx.remote || typeof ctx.remote.$on !== 'function') return
      const schedule = ctx.remote.schedule
      if (!schedule || typeof schedule.catalog !== 'function') return
      ctx.effect(() => {
        let disposed = false
        let debounce
        let refreshSeq = 0
        const seen = new Map()
        let seeded = false
        const refresh = async () => {
          const seq = ++refreshSeq
          let result
          try { result = await schedule.catalog() } catch (_error) { return }
          if (disposed || seq !== refreshSeq || !result || result.ok !== true) return
          const entries = Array.isArray(result.value) ? result.value : []
          for (const entry of entries) {
            if (!entry || entry.id === undefined) continue
            const receipt = entry.lastDelivery
            const key = receipt ? String(receipt.messageId || receipt.scheduledAt || '') : ''
            const previous = seen.get(entry.id)
            seen.set(entry.id, key)
            if (!seeded || key === '' || key === previous) continue
            if (!canDeliver(ctx, 'schedule', 'always', receipt.targetSessionId)) continue
            const t = ctx.locale.bind(NS)
            const lines = [t('scheduleStarted')]
            const prompt = trimDetail(entry.prompt)
            if (prompt !== '') lines.push(prompt)
            void notify(ctx, {
              category: 'schedule',
              when: 'always',
              sessionId: receipt.targetSessionId,
              title: String(entry.title || t('scheduleStarted')),
              tag: 'dsh-schedule-' + String(entry.id),
              lines,
              data: {},
            })
          }
          seeded = true
        }
        const onChanged = () => {
          if (debounce !== undefined) window.clearTimeout(debounce)
          debounce = window.setTimeout(() => {
            debounce = undefined
            void refresh()
          }, 500)
        }
        let offChanged
        try { offChanged = ctx.remote.$on('schedule/changed', onChanged) } catch (_error) { /* schedule events absent */ }
        void refresh()
        return () => {
          disposed = true
          if (debounce !== undefined) window.clearTimeout(debounce)
          if (typeof offChanged === 'function') offChanged()
        }
      }, 'dsh-notifications: scheduled tasks')
    }

    // ---- plugin operations -------------------------------------------------
    function startPluginEvents(ctx) {
      if (typeof EventSource === 'undefined') return
      ctx.effect(() => {
        let source
        try { source = new EventSource(PLUGIN_EVENTS_PATH + '?clientId=' + encodeURIComponent(getClientId())) } catch (_error) { return }
        const onMessage = (event) => {
          let data
          try { data = JSON.parse(event.data) } catch (_error) { return }
          if (!data || data.type !== 'plugin-operation') return
          if (!canDeliver(ctx, 'plugins', 'away', undefined)) return
          if (data.changed !== true && data.application !== 'failed'
            && data.application !== 'restart-required' && data.application !== 'overridden'
            && !data.errorCode) return
          const t = ctx.locale.bind(NS)
          const reasonKey = data.reason === 'install'
            ? 'pluginInstalled'
            : data.reason === 'remove'
              ? 'pluginRemoved'
              : data.reason === 'bundle' ? 'pluginBundleChanged' : 'pluginChanged'
          const failed = data.application === 'failed'
          const lines = [t(failed ? 'pluginOperationFailed' : reasonKey)]
          if (data.target) {
            lines.push(String(data.target) + (data.version ? ' ' + String(data.version) : ''))
          } else if (data.version) {
            lines.push(String(data.version))
          }
          if (failed) {
            if (data.errorCode) lines.push(String(data.errorCode))
          } else {
            const application = data.application
            const statusKey = application === 'restart-required'
              ? 'pluginRestartRequired'
              : application === 'overridden'
                ? 'pluginOverridden'
                : application === 'cancelled' ? 'pluginCancelled' : 'pluginApplied'
            let status = t(statusKey)
            if (data.errorCode) status += ': ' + String(data.errorCode)
            lines.push(status)
          }
          void notify(ctx, {
            category: 'plugins',
            when: 'away',
            title: t('plugins'),
            tag: 'dsh-plugin-' + String(data.id || Date.now()),
            lines,
            data: {},
          })
        }
        source.addEventListener('message', onMessage)
        return () => {
          try { source.removeEventListener('message', onMessage) } catch (_error) { /* closed */ }
          try { source.close() } catch (_error) { /* closed */ }
        }
      }, 'dsh-notifications: plugin operations')
    }

    // ---- background jobs ---------------------------------------------------
    function startJobs(ctx) {
      if (!ctx.jobs || !ctx.jobs.state || typeof ctx.jobs.watchRows !== 'function') return
      ctx.effect(() => {
        const jobsSource = ctx.jobs.state
        const watched = new Map()
        const previousStatus = new Map()
        const activeSessions = new Map()

        const desiredSessions = () => {
          const desired = new Set()
          try {
            const list = ctx.sessions.list.getSnapshot()
            for (const row of Object.values(list.byId)) {
              if (row && row.retainedBy && (row.retainedBy.mainView || 0) > 0) desired.add(row.id)
            }
            const statuses = ctx.uiSession.sessionStatus.getSnapshot()
            for (const [sessionId, status] of statuses) {
              if (status && status.running === true) desired.add(sessionId)
            }
          } catch (_error) { /* catalogs unavailable */ }
          for (const [sessionId, count] of activeSessions) {
            if (count > 0) desired.add(sessionId)
          }
          return desired
        }

        const reconcile = () => {
          let desired
          try { desired = desiredSessions() } catch (_error) { return }
          for (const [sessionId, stop] of watched) {
            if (desired.has(sessionId)) continue
            try { stop() } catch (_error) { /* already stopped */ }
            watched.delete(sessionId)
          }
          for (const sessionId of desired) {
            if (watched.has(sessionId)) continue
            try { watched.set(sessionId, ctx.jobs.watchRows(sessionId)) } catch (_error) { /* watcher unavailable */ }
          }
        }

        const sync = () => {
          let snapshot
          try { snapshot = jobsSource.getSnapshot() } catch (_error) { return }
          const rows = snapshot.rows || {}
          const seenJobs = new Set()
          const counts = new Map()
          for (const [sessionId, jobs] of Object.entries(rows)) {
            let active = 0
            for (const job of Array.isArray(jobs) ? jobs : []) {
              if (job.status === 'running' || job.status === 'stopping') active += 1
              const before = previousStatus.get(job.id)
              previousStatus.set(job.id, job.status)
              if (seenJobs.has(job.id)) continue
              seenJobs.add(job.id)
              if (before === undefined || before === job.status) continue
              if (before !== 'running' && before !== 'stopping') continue
              if (job.status !== 'completed' && job.status !== 'failed' && job.status !== 'killed') continue
              const owner = job.owner || sessionId
              if (!canDeliver(ctx, 'jobs', 'away', owner)) continue
              const t = ctx.locale.bind(NS)
              const label = trimDetail(job.label) || String(job.kind || job.id)
              const heading = job.status === 'completed'
                ? t('jobCompleted', { label })
                : job.status === 'failed'
                  ? t('jobFailed', { label })
                  : t('jobStopped', { label })
              const lines = [heading]
              const detail = trimDetail(job.detail)
              if (detail !== '') lines.push(detail)
              void notify(ctx, {
                category: 'jobs',
                when: 'away',
                sessionId: owner,
                tag: 'dsh-job-' + String(job.id),
                lines,
                data: {},
              })
            }
            counts.set(sessionId, active)
          }
          activeSessions.clear()
          for (const [sessionId, count] of counts) activeSessions.set(sessionId, count)
          reconcile()
        }

        const offJobs = jobsSource.subscribe(sync)
        let offList
        let offStatus
        try { offList = ctx.sessions.list.subscribe(reconcile) } catch (_error) { /* unavailable */ }
        try { offStatus = ctx.uiSession.sessionStatus.subscribe(reconcile) } catch (_error) { /* unavailable */ }
        reconcile()
        sync()
        return () => {
          offJobs()
          if (typeof offList === 'function') offList()
          if (typeof offStatus === 'function') offStatus()
          for (const stop of watched.values()) {
            try { stop() } catch (_error) { /* already stopped */ }
          }
          watched.clear()
        }
      }, 'dsh-notifications: jobs')
    }

    // ---- background Web Push (closed DSH tab) ------------------------------
    let pushSubscription = null

    function pushSupported() {
      return typeof window !== 'undefined'
        && typeof navigator !== 'undefined'
        && 'serviceWorker' in navigator
        && 'PushManager' in window
        && 'Notification' in window
        && typeof ServiceWorkerRegistration !== 'undefined'
        && typeof ServiceWorkerRegistration.prototype.showNotification === 'function'
        && (typeof window.isSecureContext !== 'boolean' || window.isSecureContext)
    }

    function urlBase64ToUint8Array(value) {
      const padding = '='.repeat((4 - value.length % 4) % 4)
      const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/')
      const raw = atob(base64)
      const output = new Uint8Array(raw.length)
      for (let index = 0; index < raw.length; index += 1) output[index] = raw.charCodeAt(index)
      return output
    }

    async function pushRequest(path, init) {
      const response = await fetch(path, {
        credentials: 'same-origin',
        cache: 'no-store',
        ...(init || {}),
      })
      if (!response.ok) {
        let detail = ''
        try { detail = await response.text() } catch (_error) { /* no body */ }
        const error = new Error('push request failed: ' + String(response.status) + (detail ? ' ' + detail.slice(0, 200) : ''))
        error.status = response.status
        throw error
      }
      return response.json().catch(() => ({}))
    }

    async function fetchPushConfig() {
      try {
        const config = await pushRequest('api/dsh-notifications/push.config', { method: 'GET' })
        if (!config || typeof config.publicKey !== 'string' || config.publicKey === '') {
          throw new Error('push config unavailable')
        }
        return config.publicKey
      } catch (error) {
        if (error && typeof error === 'object' && error.code === undefined) error.code = 'host-unavailable'
        throw error
      }
    }

    function pushLocale(ctx) {
      try { return ctx.locale.getLocale().active } catch (_error) { return 'en' }
    }

    function pushTimeZone() {
      try { return Intl.DateTimeFormat().resolvedOptions().timeZone || '' } catch (_error) { return '' }
    }

    function pushPrefs(ctx, pushEnabledOverride) {
      return {
        master: storageGet(),
        pushEnabled: pushEnabledOverride === undefined ? currentConfig.pushEnabled : pushEnabledOverride,
        categories: currentConfig.categories,
        quietEnabled: currentConfig.quietEnabled,
        quietStart: currentConfig.quietStart,
        quietEnd: currentConfig.quietEnd,
        longRunningMinutes: currentConfig.longRunningMinutes,
        sound: currentConfig.sound,
        locale: pushLocale(ctx),
        timeZone: pushTimeZone(),
      }
    }

    function askNotificationPermission() {
      if (permission() === 'granted') return Promise.resolve('granted')
      if (!pageNotificationSupported() || typeof window.Notification.requestPermission !== 'function') {
        return Promise.resolve('denied')
      }
      return new Promise((resolve) => {
        let settled = false
        const done = (result) => {
          if (settled) return
          settled = true
          resolve(result)
        }
        try {
          const request = window.Notification.requestPermission(done)
          if (request && typeof request.then === 'function') request.then(done, () => { done(permission()) })
        } catch (_error) {
          done('denied')
        }
      })
    }

    async function currentPushSubscription() {
      if (!pushSupported()) return null
      const registration = await ensureServiceWorker()
      if (!registration || !registration.pushManager) return null
      return registration.pushManager.getSubscription()
    }

    async function ensurePushSubscription() {
      if (!pushSupported()) {
        const error = new Error('push unsupported')
        error.code = 'unsupported'
        throw error
      }
      const registration = await ensureServiceWorker()
      if (!registration || !registration.pushManager) {
        const error = new Error('push unsupported')
        error.code = 'unsupported'
        throw error
      }
      const existing = await registration.pushManager.getSubscription()
      if (existing) return existing
      const publicKey = await fetchPushConfig()
      return registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      })
    }

    async function registerPushSubscription(ctx, subscription, pushEnabledOverride) {
      try {
        await pushRequest('api/dsh-notifications/push.subscribe', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            subscription: subscription.toJSON(),
            clientId: getClientId(),
            prefs: pushPrefs(ctx, pushEnabledOverride),
          }),
        })
      } catch (error) {
        if (error && typeof error === 'object' && error.code === undefined) {
          error.code = error.status === 404 ? 'host-unavailable' : 'subscribe-failed'
        }
        throw error
      }
    }

    async function dropPushSubscription(ctx, subscription) {
      try {
        await pushRequest('api/dsh-notifications/push.unsubscribe', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        })
      } catch (_error) { /* Host already forgot it */ }
      try { await subscription.unsubscribe() } catch (_error) { /* browser already removed it */ }
    }

    async function enablePush(ctx) {
      if (!pushSupported()) {
        const error = new Error('push unsupported')
        error.code = 'unsupported'
        throw error
      }
      if (await askNotificationPermission() !== 'granted') {
        const error = new Error('notification permission denied')
        error.code = 'permission'
        throw error
      }
      let subscription
      try {
        subscription = await ensurePushSubscription()
      } catch (error) {
        if (error && typeof error === 'object' && error.code === undefined) error.code = 'subscribe-failed'
        throw error
      }
      pushSubscription = subscription
      await registerPushSubscription(ctx, subscription, true)
    }

    async function disablePush(ctx) {
      const subscription = await currentPushSubscription() || pushSubscription
      pushSubscription = null
      if (subscription) await dropPushSubscription(ctx, subscription)
    }

    async function syncPush(ctx) {
      if (!pushSupported()) return
      const current = await currentPushSubscription()
      if (!currentConfig.pushEnabled) {
        const subscription = current || pushSubscription
        if (subscription) await dropPushSubscription(ctx, subscription)
        pushSubscription = null
        return
      }
      if (permission() !== 'granted') return
      let subscription = current
      if (!subscription) {
        try { subscription = await ensurePushSubscription() } catch (_error) { return }
      }
      pushSubscription = subscription
      try { await registerPushSubscription(ctx, subscription) } catch (_error) { /* Host push is not active */ }
    }

    async function requestTestPush(ctx) {
      if (!pushSupported()) {
        const error = new Error('push unsupported')
        error.code = 'unsupported'
        throw error
      }
      const subscription = await currentPushSubscription() || pushSubscription
      if (!subscription) {
        const error = new Error('no push subscription')
        error.code = 'no-subscription'
        throw error
      }
      await pushRequest('api/dsh-notifications/push.test', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      })
    }

    function startPushSync(ctx) {
      if (!pushSupported()) return
      ctx.effect(() => {
        let disposed = false
        let timer
        const schedule = () => {
          if (disposed) return
          if (timer !== undefined) window.clearTimeout(timer)
          timer = window.setTimeout(() => {
            timer = undefined
            if (!disposed) void syncPush(ctx).catch(() => {})
          }, 250)
        }
        const offConfig = subscribeConfig(schedule)
        let offLocale
        try {
          if (ctx.locale && typeof ctx.locale.subscribe === 'function') offLocale = ctx.locale.subscribe(schedule)
        } catch (_error) { /* locale notifications unavailable */ }
        const reschedule = () => schedule()
        window.addEventListener('focus', reschedule)
        document.addEventListener('visibilitychange', reschedule)
        schedule()
        return () => {
          disposed = true
          offConfig()
          window.removeEventListener('focus', reschedule)
          document.removeEventListener('visibilitychange', reschedule)
          if (timer !== undefined) window.clearTimeout(timer)
          if (typeof offLocale === 'function') offLocale()
        }
      }, 'dsh-notifications: background push sync')
    }

    // ---- service worker + clicks ------------------------------------------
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
        if (!data || typeof data !== 'object') return
        if (data.type === 'dsh-notifications:open') {
          if (data.sessionId !== undefined) openSession(ctx, data.sessionId)
          return
        }
        if (data.type === 'dsh-notifications:action') {
          if (data.sessionId === undefined) return
          try {
            const status = ctx.uiSession.sessionStatus.getSnapshot().get(data.sessionId)
            const pending = status && status.pendingInteraction
            if (pending && pending.kind === 'approval'
              && String(pending.key) === String(data.requestKey)
              && typeof pending.answer === 'function') {
              void pending.answer(data.action === 'reject' ? 'rejected' : 'allowed-once').catch(() => {})
            }
          } catch (_error) { /* request already settled */ }
        }
      }
      ctx.effect(() => {
        navigator.serviceWorker.addEventListener('message', onMessage)
        return () => { navigator.serviceWorker.removeEventListener('message', onMessage) }
      }, 'dsh-notifications: notification clicks')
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

      ctx.effect(() => {
        const onStorage = (event) => {
          if (event && event.key && event.key !== CONFIG_KEY && event.key !== STORAGE_KEY) return
          currentConfig = readConfig()
          notifyConfigChanged()
        }
        window.addEventListener('storage', onStorage)
        return () => window.removeEventListener('storage', onStorage)
      }, 'dsh-notifications: cross-tab config')

      startServiceWorker(ctx)
      startPushSync(ctx)
      listenForServiceWorkerMessages(ctx)
      openSessionFromPush(ctx)

      function NotificationsRow(props) {
        const t = props.t || bound
        const [state, setState] = React.useState(readRowState)
        const [busy, setBusy] = React.useState(false)
        const [failure, setFailure] = React.useState('')
        const [expanded, setExpanded] = React.useState(false)
        const [config, setConfig] = React.useState(getConfig)
        const [testing, setTesting] = React.useState(false)
        const [pushBusy, setPushBusy] = React.useState(false)
        const [pushError, setPushError] = React.useState('')
        const [pushSuccess, setPushSuccess] = React.useState('')
        const [pushHost, setPushHost] = React.useState('unknown')
        const uid = String(useId()).replace(/[^a-zA-Z0-9_-]/g, '') || 'dsh'
        const detailsId = 'dshn-details-' + uid

        React.useEffect(() => {
          const offConfig = subscribeConfig(() => {
            setConfig(getConfig())
            setState(readRowState())
          })
          const recheck = () => {
            setState(readRowState())
            if (permission() === 'granted') setFailure('')
          }
          window.addEventListener('focus', recheck)
          document.addEventListener('visibilitychange', recheck)
          return () => {
            offConfig()
            window.removeEventListener('focus', recheck)
            document.removeEventListener('visibilitychange', recheck)
          }
        }, [])

        React.useEffect(() => {
          if (!expanded || !pushSupported()) return undefined
          let cancelled = false
          void fetchPushConfig().then(() => {
            if (!cancelled) setPushHost('ready')
          }, () => {
            if (!cancelled) setPushHost('unavailable')
          })
          return () => { cancelled = true }
        }, [expanded])

        const changeConfig = (mutator) => {
          updateConfig(mutator(getConfig()))
        }

        const toggle = () => {
          if (busy) return
          if (state === 'on') {
            storageSet(false)
            notifyConfigChanged()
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
              notifyConfigChanged()
              setFailure('')
              setState(readRowState())
              return
            }
            setFailure(t('blocked'))
            return
          }
          if (permission() === 'granted') {
            storageSet(true)
            notifyConfigChanged()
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
              notifyConfigChanged()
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
          if (testing) return
          if (!supported()) {
            setFailure(t('unsupported'))
            return
          }
          if (permission() === 'denied') {
            setFailure(t('blocked'))
            return
          }
          setTesting(true)
          setFailure('')
          void present(ctx, t('title'), { body: t('testBody'), tag: 'dsh-notifications-test' }, undefined, {})
            .then((handle) => {
              setTesting(false)
              if (handle === undefined) setFailure(t('testFailed'))
            }, () => {
              setTesting(false)
              setFailure(t('testFailed'))
            })
        }

        const pushFailure = (error) => {
          if (error && error.code === 'host-unavailable') setPushHost('unavailable')
          if (error && error.code === 'permission') {
            return permission() === 'denied' ? t('blocked') : t('notGranted')
          }
          if (error && error.code === 'unsupported') return t('pushUnsupported')
          if (error && error.code === 'host-unavailable') return t('pushHostUnavailable')
          return t('pushFailed')
        }

        const togglePush = () => {
          if (pushBusy) return
          if (!pushSupported()) {
            setPushError(t('pushUnsupported'))
            return
          }
          setPushBusy(true)
          setPushError('')
          setPushSuccess('')
          void (async () => {
            try {
              if (getConfig().pushEnabled) {
                await disablePush(ctx)
                changeConfig((current) => ({ ...current, pushEnabled: false }))
              } else {
                await enablePush(ctx)
                changeConfig((current) => ({ ...current, pushEnabled: true }))
              }
            } catch (error) {
              setPushError(pushFailure(error))
            } finally {
              setPushBusy(false)
            }
          })()
        }

        const testPush = () => {
          if (pushBusy) return
          setPushBusy(true)
          setPushError('')
          setPushSuccess('')
          void requestTestPush(ctx).then(() => {
            setPushBusy(false)
            setPushSuccess(t('pushSent'))
          }, (error) => {
            setPushBusy(false)
            const notRegistered = error && (error.code === 'no-subscription' || error.status === 404)
            setPushError(t(notRegistered ? 'pushTestUnknown' : 'pushTestFailed'))
          })
        }

        const on = state === 'on'
        const pushAvailable = pushSupported()
        const showSettings = state !== 'unsupported'
        const quietValid = config.quietStart !== config.quietEnd
        const hint = state === 'blocked'
          ? t('blocked')
          : state === 'unsupported' ? t('unsupported') : failure
        const describedBy = 'dshn-desc-' + uid + (hint ? ' dshn-hint-' + uid : '')
        const quietLine = config.quietEnabled && quietValid
          ? h('div', { className: 'dshn-note' }, t('quietActive', { start: config.quietStart, end: config.quietEnd }))
          : null
        const pushNoteId = 'dshn-push-note-' + uid
        const pushErrorId = 'dshn-push-error-' + uid
        const pushSuccessId = 'dshn-push-success-' + uid
        const pushCanEnable = pushAvailable && on && pushHost !== 'unavailable'
        const pushDisabled = pushBusy || (!config.pushEnabled && !pushCanEnable)
        const pushDescribedBy = pushNoteId + (pushError ? ' ' + pushErrorId : '') + (pushSuccess ? ' ' + pushSuccessId : '')
        const pushStatusLine = config.pushEnabled && pushAvailable
          ? h('div', { className: 'dshn-note' }, pushHost === 'unavailable'
            ? t('pushHostUnavailable')
            : state === 'blocked'
              ? t('pushStatusBlocked')
              : !on
                ? t('pushStatusMuted')
                : t('pushStatusOn'))
          : null
        const pushNote = !pushAvailable
          ? t('pushUnsupported')
          : pushHost === 'unavailable' ? t('pushHostUnavailable') : t('pushNote')

        const switchButton = (checked, onClick, ariaLabel, disabled = false, describedByValue) => h('button', {
          type: 'button',
          role: 'switch',
          className: 'dshn-switch',
          'aria-checked': checked,
          'aria-label': ariaLabel,
          'aria-describedby': describedByValue,
          disabled: disabled === true,
          onClick,
        }, h('span', { className: 'dshn-thumb', 'aria-hidden': 'true' }))

        const optionSwitch = (label, checked, onClick, key) => h('div', { className: 'dshn-option', key },
          h('span', { className: 'dshn-option-label' }, label),
          switchButton(checked, onClick, label))

        const timeField = (labelKey, field) => h('label', { className: 'dshn-inline' },
          h('span', { className: 'dshn-note' }, t(labelKey)),
          h('input', {
            type: 'time',
            className: 'dshn-time',
            value: config[field],
            'aria-label': t(labelKey),
            onChange: (event) => {
              const value = event.target.value
              changeConfig((current) => ({
                ...current,
                [field]: isClock(value) ? value : current[field],
              }))
            },
          }))

        const details = showSettings && expanded
          ? h('div', { className: 'dshn-details', id: detailsId },
            h('div', { className: 'dshn-group-label' }, t('categoriesTitle')),
            h('div', { className: 'dshn-grid' },
              CATEGORY_KEYS.map((key) => optionSwitch(
                t(CATEGORY_LABELS[key]),
                config.categories[key] !== false,
                () => changeConfig((current) => ({
                  ...current,
                  categories: { ...current.categories, [key]: current.categories[key] === false },
                })),
                key,
              )),
            ),
            h('div', { className: 'dshn-control-row' },
              h('span', { className: 'dshn-option-label' }, t('longRunningAfter')),
              h('div', { className: 'dshn-inline' },
                h('input', {
                  type: 'number',
                  className: 'dshn-number',
                  min: 0,
                  max: 1440,
                  step: 1,
                  value: config.longRunningMinutes > 0 ? config.longRunningMinutes : '',
                  'aria-label': t('longRunningAfter'),
                  onChange: (event) => {
                    const value = Number(event.target.value)
                    changeConfig((current) => ({
                      ...current,
                      longRunningMinutes: Number.isFinite(value)
                        ? Math.min(1440, Math.max(0, Math.round(value)))
                        : 0,
                    }))
                  },
                }),
                h('span', { className: 'dshn-note' }, t('minutes')),
              ),
            ),
            h('div', { className: 'dshn-note' }, t('longRunningNote')),
            h('div', { className: 'dshn-note' }, t('defaultsNote')),
            h('div', { className: 'dshn-group-label' }, t('deliveryTitle')),
            h('div', { className: 'dshn-control-row' },
              h('span', { className: 'dshn-option-label' }, t('sound')),
              switchButton(
                config.sound !== false,
                () => changeConfig((current) => ({ ...current, sound: current.sound === false })),
                t('sound'),
              ),
            ),
            h('div', { className: 'dshn-control-row', role: 'group', 'aria-label': t('quietHours') },
              h('span', { className: 'dshn-option-label' }, t('quietHours')),
              h('div', { className: 'dshn-inline' },
                timeField('quietFrom', 'quietStart'),
                timeField('quietTo', 'quietEnd'),
                switchButton(
                  config.quietEnabled === true,
                  () => changeConfig((current) => ({ ...current, quietEnabled: current.quietEnabled !== true })),
                  t('quietHours'),
                ),
              ),
            ),
            h('div', { className: 'dshn-note' }, t('quietNote')),
            config.quietEnabled && !quietValid
              ? h('div', { className: 'dshn-hint', role: 'alert' }, t('quietInvalid'))
              : null,
            h('div', { className: 'dshn-note' }, t('deliveryNote')),
            h('div', { className: 'dshn-group-label' }, t('pushGroup')),
            h('div', { className: 'dshn-control-row' },
              h('span', { className: 'dshn-option-label' }, t('pushTitle')),
              switchButton(
                config.pushEnabled === true,
                togglePush,
                t('pushTitle'),
                pushDisabled,
                pushDescribedBy,
              ),
            ),
            h('div', { className: 'dshn-note', id: pushNoteId }, pushNote),
            on && config.pushEnabled && pushAvailable && pushHost !== 'unavailable'
              ? h('button', {
                type: 'button',
                className: 'dshn-test',
                disabled: pushBusy,
                onClick: testPush,
              }, t('testPush'))
              : null,
            on && config.pushEnabled && pushAvailable && pushHost !== 'unavailable'
              ? h('div', { className: 'dshn-note' }, t('pushTestHint'))
              : null,
            pushSuccess
              ? h('div', { className: 'dshn-note', id: pushSuccessId, role: 'status' }, pushSuccess)
              : null,
            pushError
              ? h('div', { className: 'dshn-hint', id: pushErrorId, role: 'alert' }, pushError)
              : null,
          )
          : null

        return h('div', { className: 'dshn-row' },
          h('div', { className: 'dshn-head' },
            h('div', { className: 'dshn-text' },
              h('div', { className: 'dshn-title' }, t('title')),
              h('div', { className: 'dshn-desc', id: 'dshn-desc-' + uid }, t('description')),
              quietLine,
              pushStatusLine,
              hint ? h('div', { className: 'dshn-hint', id: 'dshn-hint-' + uid, role: 'alert' }, hint) : null,
              h('div', { className: 'dshn-actions' },
                on ? h('button', {
                  type: 'button',
                  className: 'dshn-test',
                  disabled: testing,
                  onClick: sendTest,
                }, t('test')) : null,
                showSettings ? h('button', {
                  type: 'button',
                  className: 'dshn-test',
                  'aria-expanded': expanded,
                  'aria-controls': detailsId,
                  onClick: () => setExpanded((value) => !value),
                }, t(expanded ? 'fewerSettings' : 'moreSettings')) : null,
              ),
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
          ),
          details,
          h('style', null, CSS),
        )
      }

      startSessionNotifier(ctx)
      startErrorNotifier(ctx)
      startPluginEvents(ctx)
      if (typeof ctx.inject === 'function') {
        // Namespaced Remote faces are services: declare them so Cordis can
        // provide `remote.schedule` and park the notifier until it exists.
        ctx.inject(['remote', 'remote.schedule', 'locale'], (scope) => { startScheduleNotifier(scope) })
        ctx.inject(['jobs', 'sessions', 'uiSession', 'locale'], (scope) => { startJobs(scope) })
      }

      ctx.slots.inject('settings.general.item', () => ctx.slots.register({
        name: 'settings.general.item',
        id: 'dsh-notifications',
        order: 35,
        locale: NS,
      }, NotificationsRow))
    }

    return {
      inject: ['slots', 'sessions', 'uiSession', 'locale', 'remote'],
      apply,
    }
  },
})
