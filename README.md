# DSH desktop notifications

Browser notifications for DeepSeek Harness sessions. The Settings row lives in
**Settings > General > Desktop notifications**; **More settings** opens the event
categories, delivery options, quiet hours, and long-running reminder controls.

## Events

All categories are enabled by default; switch off any category you do not want.
Settings are per browser.

- **Finished sessions**: the notification carries the workspace folder and the
  last assistant summary. It fires when DSH is hidden or unfocused, or when you
  are viewing another session. The click opens that session.
- **Waiting for action**: approvals, questions, and plan reviews notify even
  while the chat is on screen. Approval notifications name the tool, include the
  localized reason when available, and offer **Allow once** / **Reject** actions
  (on browsers that support notification actions through a service worker);
  question notifications include the first question text.
- **Errors**: Session-level failures from the authenticated event stream. They
  notify even while DSH is focused.
- **Scheduled tasks**: a scheduled delivery announces the task title and prompt
  even while DSH is focused. Execution completion and failures still arrive
  through the normal session completion and error categories.
- **Background jobs**: completed, failed, or stopped jobs are announced while
  the page is away (hidden or unfocused).
- **Subagents**: completed subagent sessions are announced while the page is
  away.
- **Plugins**: settled install/update/remove/toggle operations from the plugin
  manager, including failures and restart-required results, are announced while
  the page is away.
- **Long-running sessions**: the first reminder fires after the configured
  number of minutes, then every interval while the session keeps running and the
  page is away.

## Settings

Every category can be switched independently. Sound can be muted. Quiet hours
suppress completion, scheduled-task, job, subagent, plugin, and long-running
notifications; **waiting-for-action** and **error** alerts still appear. The
long-running reminder interval is configurable in minutes (empty or 0 disables
it). Settings are stored per browser in `localStorage`.

Enable notifications in **Settings > General > Desktop notifications** and accept
the browser permission prompt. Use **Send a test notification** to check delivery.

Delivery rules at a glance:

| Category | While DSH is focused | While DSH is away |
|---|---|---|
| Waiting for action, errors | yes | yes |
| Finished sessions | other session only | yes |
| Scheduled tasks | yes | yes |
| Jobs, subagents, plugins, reminders | no | yes |

## Delivery

Delivery prefers a service worker served at `/dsh-notifications-worker.js` —
Chrome on Android refuses the page `Notification` constructor and needs
`ServiceWorkerRegistration.showNotification`. Browsers without that capability
fall back to the page notification API. Plugin-manager operations reach open
pages through the Host SSE route `/dsh-notifications-events`.

The DSH tab must stay open; notifications are raised by the page and its service
worker, not by a push service. True closed-browser push would require Web Push
infrastructure (VAPID keys, a push subscription store, and a delivery path from
the Host), which this bundle does not implement. Multiple open tabs may each
raise the same notification. Background timers and SSE may be throttled or
frozen by the browser while a tab is inactive.

An approval request is presented (and can notify) only in a browser that holds
the Session scope; another browser browsing a different Session cannot answer
that request.
