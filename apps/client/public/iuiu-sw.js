self.addEventListener("push", event => {
  let payload;
  try { payload = event.data?.json(); } catch { payload = null; }
  event.waitUntil(self.registration.showNotification(payload?.title || "灰盒战场", {
    body: payload?.body || "收到了新的对战邀请",
    icon: "./arena.png",
    data: { room: payload?.data?.roomCode || payload?.roomCode }
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const link = new URL("./", self.location.href);
  if (event.notification.data?.room) link.searchParams.set("room", event.notification.data.room);
  event.waitUntil(self.clients.openWindow(link.href));
});
