import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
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

export function hasFirebaseConfig(): boolean {
  return Boolean(
    typeof firebaseConfig.apiKey === 'string' &&
      firebaseConfig.apiKey.trim().length > 0 &&
      typeof firebaseConfig.appId === 'string' &&
      firebaseConfig.appId.trim().length > 0,
  );
}

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function waitForFirebaseAuthReady(): Promise<void> {
  if (!hasFirebaseConfig()) return;
  try {
    if (typeof firebaseAuth.authStateReady === 'function') {
      await firebaseAuth.authStateReady();
    }
  } catch {
    // Ignore when Firebase Web key is absent or unavailable offline
  }
}

export async function signInWithGoogle(): Promise<string> {
  if (!hasFirebaseConfig()) {
    throw new Error(
      'Google Sign-In requires Firebase Web keys (VITE_FIREBASE_API_KEY) in this environment. Use Anonymous Encrypted Cloud Backup instead!',
    );
  }
  const credential = await signInWithPopup(firebaseAuth, googleProvider);
  return credential.user.getIdToken();
}

export async function signInWithAppleEmail(
  email: string,
  password: string,
  isRegister: boolean,
): Promise<{ idToken: string | null; verificationSent: boolean }> {
  if (!isAppleEmail(email)) {
    throw new Error(
      'Email & Password sign-in is strictly for Apple/iPhone emails (@icloud.com, @me.com, @mac.com, @privaterelay.appleid.com). Please use Google Sign-In instead.',
    );
  }

  if (!hasFirebaseConfig()) {
    throw new Error(
      'Apple Email Sign-In requires Firebase Web keys (VITE_FIREBASE_API_KEY) in this environment. Use Anonymous Encrypted Cloud Backup instead!',
    );
  }

  if (isRegister) {
    const credential = await createUserWithEmailAndPassword(firebaseAuth, email.trim(), password);
    await sendEmailVerification(credential.user);
    return { idToken: null, verificationSent: true };
  }

  const credential = await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
  if (!credential.user.emailVerified) {
    await sendEmailVerification(credential.user);
    throw new Error(
      'Please verify your Apple email via the inbox link we just sent before syncing.',
    );
  }

  return { idToken: await credential.user.getIdToken(), verificationSent: false };
}

export async function signOutFirebase(): Promise<void> {
  if (!hasFirebaseConfig()) return;
  await firebaseSignOut(firebaseAuth);
}

export async function requestFcmPushToken(): Promise<string | null> {
  if (!hasFirebaseConfig()) return null;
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
