# Desktop notifications

Shows a system browser notification when a session finishes or waits for you
(approval, question, or plan review). A finished-session notification carries
the workspace folder and the last assistant summary; a waiting notification
carries the folder and what is waiting. Waiting notifications are raised even
when the chat is on screen, because the approval card is actionable. The
notification stays useful while the DSH tab is in the background; clicking it
focuses DSH and opens that session.

Delivery prefers a small service worker served at
`/dsh-notifications-worker.js` — Chrome on Android refuses the page
`Notification` constructor and needs `ServiceWorkerRegistration.showNotification`.
Browsers without that capability fall back to the page notification API.

Enable it in **Settings → General → Desktop notifications** and accept the
browser's permission prompt. The opt-in is per browser and per site; turning
the switch off stops notifications without revoking the browser permission.
Use **Send a test notification** to check the setup.

Limitations: the DSH tab must stay open (notifications are raised by the page,
not by a push service); multiple open tabs may each raise the same
notification; the browser controls notification permission and may hide or
silence notifications depending on its own settings.
