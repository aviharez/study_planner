self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "Pengingat Belajar Study Planner",
    body: "Waktunya cek jadwal belajarmu hari ini.",
    url: "/hari-ini",
  };

  if (event.data) {
    try {
      payload = { ...payload, ...event.data.json() };
    } catch {
      payload.body = event.data.text();
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icon-192.svg",
      badge: "/icon-192.svg",
      data: { url: payload.url || "/hari-ini" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = new URL(
    event.notification.data?.url || "/hari-ini",
    self.location.origin,
  ).href;

  event.waitUntil(
    (async () => {
      const windowClients = await clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const appClient = windowClients.find((client) =>
        client.url.startsWith(self.location.origin),
      );

      if (appClient) {
        try {
          if ("navigate" in appClient) {
            const navigated = await appClient.navigate(targetUrl);
            if (navigated && "focus" in navigated) return navigated.focus();
          }
          if ("focus" in appClient) return appClient.focus();
        } catch {
          // Jika navigate gagal di browser, lanjut buka tab baru di bawah
        }
      }

      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })(),
  );
});