import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { getMessaging, getToken, isSupported } from 'firebase/messaging';
import { isAppleEmail } from './appleEmail';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'theplanape.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'theplanape',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'theplanape.appspot.com',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

export const firebaseApp = initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(firebaseApp);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function signInWithGoogle(): Promise<string> {
  const credential = await signInWithPopup(firebaseAuth, googleProvider);
  return credential.user.getIdToken();
}

export async function signInWithAppleEmail(
  email: string,
  password: string,
  isRegister: boolean,
): Promise<string> {
  if (!isAppleEmail(email)) {
    throw new Error(
      'Email & Password sign-in is strictly for Apple/iPhone emails (@icloud.com, @me.com, @mac.com). Please use Google Sign-In instead.',
    );
  }

  const credential = isRegister
    ? await createUserWithEmailAndPassword(firebaseAuth, email.trim(), password)
    : await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);

  return credential.user.getIdToken();
}

export async function signOutFirebase(): Promise<void> {
  await firebaseSignOut(firebaseAuth);
}

export async function requestFcmPushToken(): Promise<string | null> {
  const supported = await isSupported();
  if (!supported || typeof Notification === 'undefined') {
    return null;
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return null;
  }

  const messaging = getMessaging(firebaseApp);
  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
  if (!vapidKey) return null;

  const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
  return getToken(messaging, {
    vapidKey,
    serviceWorkerRegistration: registration,
  });
}
