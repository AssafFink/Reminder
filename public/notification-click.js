// Loaded into the generated service worker through workbox.importScripts.
// The app itself presents the reminder once it is in the foreground.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(openApp())
})

async function openApp() {
  const { scope } = self.registration
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  // Other sites may share this origin.
  const appWindow = windows.find(({ url }) => url.startsWith(scope))
  try {
    if (appWindow) return await appWindow.focus()
  } catch {
    // The window may have closed meanwhile.
  }
  return self.clients.openWindow(scope)
}
