import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  doc,
  Firestore,
  getDocFromServer,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

export const ADMIN_BOOTSTRAP_EMAIL = 'uzorbenny51@gmail.com';
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_AUTH_SETTINGS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`;
export const FIREBASE_AUTH_PROVIDERS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;
export const FIREBASE_AUTH_USERS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/users`;

function createFirestoreClient(): Firestore {
  const transportSettings = {
    experimentalForceLongPolling: true,
    experimentalLongPollingOptions: { timeoutSeconds: 15 },
  };
  try {
    return initializeFirestore(
      app,
      {
        ...transportSettings,
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch (err) {
    console.warn('Falling back to in-memory Firestore cache:', err);
    return initializeFirestore(
      app,
      {
        ...transportSettings,
        localCache: memoryLocalCache(),
      },
      firebaseConfig.firestoreDatabaseId
    );
  }
}

export const db = createFirestoreClient();

export const auth = getAuth(app);
void setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.warn('Could not enable local auth persistence:', err);
});

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export interface AuthErrorDetails {
  code: string;
  message: string;
  hostname: string;
}

export function getCurrentAuthHostname(): string {
  if (typeof window === 'undefined') return '';
  return window.location.hostname;
}

export function getAuthErrorDetails(error: unknown): AuthErrorDetails {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  const hostname = getCurrentAuthHostname();

  switch (code) {
    case 'auth/popup-blocked':
      return {
        code,
        hostname,
        message:
          'Sign-in popup was blocked by your browser. Allow popups for this site or use Email & Password below.',
      };
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return {
        code,
        hostname,
        message: 'Sign-in popup was closed before completing login. Please try again.',
      };
    case 'auth/network-request-failed':
      return {
        code,
        hostname,
        message:
          'Network connection interrupted during sign-in. Check your connection and retry.',
      };
    case 'auth/unauthorized-domain':
      return {
        code,
        hostname,
        message: hostname
          ? `The domain "${hostname}" is not yet in Firebase Authentication Authorized Domains.`
          : 'This domain is not yet authorized in Firebase Authentication settings.',
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        hostname,
        message:
          'Email & Password sign-in is not enabled yet in Firebase Console (Authentication → Sign-in method).',
      };
    case 'auth/email-already-in-use':
      return {
        code,
        hostname,
        message: 'An account with this email already exists. Switch to Sign In instead.',
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        code,
        hostname,
        message: 'Incorrect email or password. Double-check your credentials or reset your password.',
      };
    case 'auth/weak-password':
      return {
        code,
        hostname,
        message: 'Please choose a stronger password (at least 6 characters).',
      };
    case 'auth/invalid-email':
      return {
        code,
        hostname,
        message: 'Please enter a valid email address.',
      };
    case 'auth/too-many-requests':
      return {
        code,
        hostname,
        message: 'Too many sign-in attempts. Wait a few moments and try again.',
      };
    default:
      return {
        code,
        hostname,
        message:
          error instanceof Error ? error.message : 'Unable to complete sign-in.',
      };
  }
}

export function formatAuthError(error: unknown): string {
  return getAuthErrorDetails(error).message;
}

export async function signInWithGoogle() {
  await setPersistence(auth, browserLocalPersistence);
  return signInWithPopup(auth, googleProvider);
}

export async function signUpWithEmail(displayName: string, email: string, password: string) {
  await setPersistence(auth, browserLocalPersistence);
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const safeName = displayName.trim().slice(0, 60);
  if (safeName) {
    await updateProfile(credential.user, { displayName: safeName });
  }
  await sendEmailVerification(credential.user);
  return credential;
}

export async function signInWithEmail(email: string, password: string) {
  await setPersistence(auth, browserLocalPersistence);
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function sendResetPassword(email: string) {
  return sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationEmail() {
  if (!auth.currentUser) {
    throw new Error('No signed-in account to verify.');
  }
  return sendEmailVerification(auth.currentUser);
}

export async function refreshCurrentUser() {
  if (!auth.currentUser) return null;
  await auth.currentUser.reload();
  await auth.currentUser.getIdToken(true);
  return auth.currentUser;
}

interface GoogleOAuthTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

interface GoogleGsiWindow extends Window {
  google?: {
    accounts?: {
      oauth2?: {
        initTokenClient: (config: {
          client_id: string;
          scope: string;
          callback: (response: { access_token?: string; error?: string; error_description?: string }) => void;
          error_callback?: (err: { type?: string; message?: string }) => void;
        }) => GoogleOAuthTokenClient;
      };
    };
  };
}

let gsiLoadPromise: Promise<void> | null = null;

function ensureGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Sign-In requires a browser environment.'));
  }
  const win = window as GoogleGsiWindow;
  if (win.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gsiLoadPromise) {
    return gsiLoadPromise;
  }

  gsiLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('Could not load Google Identity script.')),
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gsiLoadPromise = null;
      reject(new Error('Could not load Google Identity script.'));
    };
    document.head.appendChild(script);
  });

  return gsiLoadPromise;
}

export async function signInWithGoogleIdentityFallback() {
  const clientId = firebaseConfig.oAuthClientId;
  if (!clientId) {
    throw new Error('Google OAuth client ID is not configured for this project.');
  }

  await setPersistence(auth, browserLocalPersistence);
  await ensureGoogleIdentityScript();

  const win = window as GoogleGsiWindow;
  const oauth2 = win.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google OAuth client failed to initialize in this browser.');
  }

  const accessToken = await new Promise<string>((resolve, reject) => {
    const tokenClient = oauth2.initTokenClient({
      client_id: clientId,
      scope: 'openid email profile',
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(
            new Error(
              response.error_description ||
                response.error ||
                'Google OAuth did not return an access token.'
            )
          );
          return;
        }
        resolve(response.access_token);
      },
      error_callback: (err) => {
        reject(new Error(err.message || err.type || 'Google OAuth popup was closed or blocked.'));
      },
    });
    tokenClient.requestAccessToken({ prompt: 'select_account' });
  });

  const credential = GoogleAuthProvider.credential(null, accessToken);
  return signInWithCredential(auth, credential);
}

export async function signOutUser() {
  return signOut(auth);
}
