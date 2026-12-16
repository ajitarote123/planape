import { initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithPopup,
  signInWithRedirect,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { getMessaging, getToken, isSupported } from 'firebase/messaging';
import { isAppleEmail } from './appleEmail';

const GOOGLE_REDIRECT_PENDING_KEY = 'planape-google-redirect-pending-v2';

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

export function isInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /FBAN|FBAV|Instagram|Line\/|MicroMessenger|WhatsApp|Snapchat/i.test(navigator.userAgent);
}

function shouldPreferRedirectAuth(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
  return isIos && isStandalone;
}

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

export async function signInWithGoogle(): Promise<{ idToken: string | null; redirected: boolean }> {
  if (!hasFirebaseConfig()) {
    throw new Error(
      'Google Sign-In requires Firebase Web keys (VITE_FIREBASE_API_KEY) in this environment. Use Anonymous Encrypted Cloud Backup instead!',
    );
  }

  if (isInAppBrowser()) {
    throw new Error(
      'Google blocks sign-in inside in-app browsers (WhatsApp/Instagram). Open PlanApe in Chrome or Safari to continue with Google.',
    );
  }

  if (shouldPreferRedirectAuth()) {
    try {
      sessionStorage.setItem(GOOGLE_REDIRECT_PENDING_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    await signInWithRedirect(firebaseAuth, googleProvider);
    return { idToken: null, redirected: true };
  }

  try {
    const credential = await signInWithPopup(firebaseAuth, googleProvider);
    return { idToken: await credential.user.getIdToken(), redirected: false };
  } catch (err) {
    const code = (err as { code?: string })?.code ?? '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      try {
        sessionStorage.setItem(GOOGLE_REDIRECT_PENDING_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      await signInWithRedirect(firebaseAuth, googleProvider);
      return { idToken: null, redirected: true };
    }
    throw err;
  }
}

export async function consumeGoogleRedirectResult(): Promise<string | null> {
  if (!hasFirebaseConfig()) return null;
  let hadPending = false;
  try {
    hadPending = sessionStorage.getItem(GOOGLE_REDIRECT_PENDING_KEY) === '1';
    sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
  } catch {
    // Ignore storage errors
  }

  try {
    const result = await getRedirectResult(firebaseAuth);
    if (result?.user) {
      return result.user.getIdToken();
    }
    if (hadPending && firebaseAuth.currentUser) {
      return firebaseAuth.currentUser.getIdToken();
    }
    return null;
  } catch (err) {
    if (hadPending) {
      throw err;
    }
    return null;
  }
}

export async function sendApplePasswordReset(email: string): Promise<void> {
  if (!isAppleEmail(email)) {
    throw new Error(
      'Password reset is only for Apple emails (@icloud.com, @me.com, @mac.com, @privaterelay.appleid.com).',
    );
  }
  if (!hasFirebaseConfig()) {
    throw new Error('Firebase Web keys are not configured in this environment.');
  }
  await sendPasswordResetEmail(firebaseAuth, email.trim());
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
