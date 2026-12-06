const safeUrl = value => typeof value === 'string' && /^\/(follow-ups|businesses)\/[a-f0-9]{24}$/i.test(value) ? value : '/follow-ups';
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = new URL(safeUrl(event.notification.data?.url), self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await clients.matchAll({type:'window', includeUncontrolled:true});
    const existing = windows.find(client => client.url === url);
    if (existing) return existing.focus();
    return clients.openWindow(url);
  })());
});
// Firebase configuration is supplied by the client via service worker URL. Public values only.
importScripts('https://www.gstatic.com/firebasejs/12.0.0/firebase-app-compat.js','https://www.gstatic.com/firebasejs/12.0.0/firebase-messaging-compat.js');
const params=new URL(self.location.href).searchParams;
firebase.initializeApp({apiKey:params.get('apiKey'),projectId:params.get('projectId'),messagingSenderId:params.get('messagingSenderId'),appId:params.get('appId')});
firebase.messaging().onBackgroundMessage(payload => {
  const data = payload.data || {};
  return self.registration.showNotification('HASVIK CRM', {body:'You have a new notification', tag:data.notificationId, data:{url:safeUrl(data.actionUrl)}});
});
