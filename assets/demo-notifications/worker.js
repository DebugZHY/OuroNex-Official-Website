// The demo page creates notifications through this registration while it is open.
self.addEventListener('notificationclick', event => {
  event.notification.close();
});
