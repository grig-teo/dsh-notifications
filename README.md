# DSH desktop notifications

Browser and background Web Push notifications for DeepSeek Harness sessions. The
Settings row lives in **Settings > General > Desktop notifications**; **More
settings** opens the event categories, delivery options, quiet hours, the
long-running reminder interval, and the background push control.

There are two delivery paths:

- **In-page** notifications are raised by the open DSH tab (through its service
  worker, or the page Notification API when no worker is available).
- **Background push** is opt-in per browser. Once enabled in **More settings**,
  the Host itself delivers notifications through Web Push, so the DSH tab and
  even the browser can be closed. The DSH Host must stay running. A DSH tab
  that is still open keeps handling its own notifications; the Host does not
  send a background push to a browser whose DSH page is still connected.

## Events

All categories are enabled by default; switch off any category you do not want.
Settings are stored per browser in `localStorage` and synchronized to the Host
for background push.

- **Finished sessions**: the notification carries the workspace folder and the
  last assistant summary. In-page, it fires when DSH is hidden or unfocused, or
  when you are viewing another session. Background push delivers it whenever no
  DSH window is open. The click opens that session.
- **Waiting for action**: approvals, questions, and plan reviews notify even
  while the chat is on screen. Approval notifications name the tool and include
  the localized reason when available; question notifications include the first
  question text. In-page notifications offer **Allow once** / **Reject**
  actions. Background push alerts you that action is needed, with no direct
  action buttons; answer in DSH.
- **Errors**: Session-level failures. They notify even while DSH is focused.
- **Scheduled tasks**: a scheduled delivery announces the task title and prompt.
  Execution completion and failures still arrive through the normal session
  completion and error categories.
- **Background jobs**: completed, failed, or stopped jobs are announced.
- **Subagents**: completed subagent sessions are announced.
- **Plugins**: settled install/update/remove/toggle operations from the plugin
  manager, including failures and restart-required results.
- **Long-running sessions**: the first reminder fires after the configured number
  of minutes, then every interval while the session keeps running. In-page
  reminders use the page timer; background push scans from the Host.

## Settings

Every category can be switched independently. Sound can be muted. Quiet hours
suppress completion, scheduled-task, job, subagent, plugin, and long-running
notifications; **waiting-for-action** and **error** alerts still appear. Quiet
hours are evaluated in the browser's current timezone, which the client reports
to the Host. The long-running reminder interval is configurable in minutes
(empty or 0 disables it).

Enable notifications in **Settings > General > Desktop notifications** and accept
the browser permission prompt. Use **Send a test notification** to check in-page
delivery.

### Background push

Open **More settings** and turn on **Push when DSH is closed**. The browser must
support the Push API and the page must be served over HTTPS. Turning the switch
on registers the existing service worker, obtains the VAPID public key from the
Host, creates a `PushSubscription`, and stores it with this browser's
preferences. Use **Send a test push** to verify the full path; the test push is
delivered even if a DSH tab is open, so it also verifies the Host-to-browser
path without closing DSH. Opening **More settings** checks that the Host push
endpoints are available; when the plugin lacks its dependency or the Host is not
running, the push control is disabled with an explanation.

After upgrading from a build without presence tracking, reload the DSH page
once. The page then registers its browser identity with its push subscription;
until it does, the Host skips regular background pushes for that subscription
to avoid showing a hidden push. An explicit test push still tries to deliver.

The push switch cannot be turned on while **Desktop notifications** is off. An
already-enabled subscription stays configured but is muted; the settings row
shows its state, and the muted switch can still be turned off. Category, sound,
quiet-hour, locale, timezone, and long-running interval changes are synced to the
Host whenever they change. A browser can unsubscribe by turning the push switch
off.

Background push requires:

- a running DSH Host (a stopped Host cannot deliver pushes);
- a secure context (HTTPS) and a browser with Push API support;
- an installed `web-push` package in this plugin's directory (installed by
  `npm install` for a linked/local install, or through the package dependency
  when installed as a package);
- certificate-valid HTTPS access from the Host to the browser's push service;
- notification permission for the DSH site.

The Host generates a VAPID key pair once and stores it, together with every
browser subscription and its preferences, in the credentials record
`dsh-notifications/push-state`. Each subscribed browser receives pushes; its own
service worker decides whether a DSH window is present. The Host never stores
notification bodies.

## Delivery

### In-page delivery

Delivery prefers the service worker served at `/dsh-notifications-worker.js` —
Chrome on Android refuses the page `Notification` constructor and needs
`ServiceWorkerRegistration.showNotification`. Browsers without that capability
fall back to the page notification API. Plugin-manager operations reach open
pages through the Host SSE route `/dsh-notifications-events`.

Multiple open tabs may each raise the same in-page notification. Background
timers and SSE may be throttled or frozen by the browser while a tab is
inactive.

Delivery rules for an open page:

| Category | While DSH is focused | While DSH is away |
|---|---|---|
| Waiting for action, errors | yes | yes |
| Finished sessions | other session only | yes |
| Scheduled tasks | yes | yes |
| Jobs, subagents, plugins, reminders | no | yes |

### Background push delivery

The Host observes sessions, approvals/questions, errors, plugins, schedules, jobs,
and long-running activity itself, using the subscription's synchronized
preferences. When no DSH window is open in that browser:

- every enabled category is deliverable (master and category switches apply);
- quiet hours suppress every category except waiting-for-action and errors;
- waiting-for-action notifications use `requireInteraction`;
- sound-off subscriptions are delivered silently.

The page's long-lived plugin-event stream doubles as browser presence. The Host
skips regular pushes while that browser has a connected DSH page, so in-page
notifications handle the event and no second notification is produced. The
service worker always renders any push it receives as the detailed payload;
this deliberately avoids Chrome's generic "This site has been updated in the
background" fallback for a push whose handler shows nothing. If the presence
stream is disconnected while a tab is open, a push can still appear; it still
carries the full event details.

The service worker also reports browser push-subscription renewals to the Host
(`push.renew`), preserving the old subscription's preferences; the page
refreshes the subscription again whenever it regains focus. Clicking a
background notification without any open DSH window in that browser navigates
to `/?dsh-notifications-session=<sessionId>`, and the client opens that session.

An approval request is presented (and can be answered) only in a browser that
holds the Session scope. Background push can alert you that a request is
waiting, but answering it still requires opening the affected Session in DSH.
In-page approval notifications can offer **Allow once** / **Reject** actions;
background push notifications do not carry actions.
