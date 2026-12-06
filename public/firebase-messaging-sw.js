// Firebase configuration is supplied by the client via service worker URL. Public values only.
importScripts('https://www.gstatic.com/firebasejs/12.0.0/firebase-app-compat.js','https://www.gstatic.com/firebasejs/12.0.0/firebase-messaging-compat.js');
const params=new URL(self.location.href).searchParams;
firebase.initializeApp({apiKey:params.get('apiKey'),projectId:params.get('projectId'),messagingSenderId:params.get('messagingSenderId'),appId:params.get('appId')});
firebase.messaging().onBackgroundMessage(payload=>{const data=payload.data||{};return self.registration.showNotification('HASVIK CRM',{body:'You have a new notification',tag:data.notificationId,data:{url:'/follow-ups'}});});
self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil(clients.openWindow('/follow-ups'));});
