/* Background FCM Web Push Service Worker for project: theplanape */
importScripts('https://www.gstatic.com/firebasejs/11.1.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/11.1.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyB4hKzXEIjZ86GhP6EgarlHyG1JDjZP7Kg',
  authDomain: 'theplanape.firebaseapp.com',
  projectId: 'theplanape',
  storageBucket: 'theplanape.appspot.com',
  messagingSenderId: '259739496819',
  appId: '1:259739496819:web:ae95812a69084658189506',
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || 'PlanApe Reminder';
  const options = {
    body: payload.notification?.body || 'Check your PlanApe tasks & streak!',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    data: payload.data || {},
  };

  self.registration.showNotification(title, options);
});
