import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getAuth,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type ActionCodeSettings,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import type { AuthProviderType } from '../types/gis';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
auth.languageCode = 'id';

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const storage = getStorage(app);
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

export function detectSignInProvider(targetUser: User | null): AuthProviderType {
  if (!targetUser) return 'unknown';
  const ids = new Set(targetUser.providerData.map((p) => p.providerId));
  const hasGoogle = ids.has('google.com');
  const hasPassword = ids.has('password');
  if (hasGoogle && hasPassword) return 'both';
  if (hasGoogle) return 'google';
  if (hasPassword) return 'password';
  return 'unknown';
}

function getContinueActionSettings(path: string): ActionCodeSettings | undefined {
  if (typeof window === 'undefined' || !window.location?.origin) return undefined;
  return {
    url: `${window.location.origin}${path}`,
    handleCodeInApp: false,
  };
}

function isContinueUriError(err: unknown): boolean {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  return (
    code === 'auth/unauthorized-continue-uri' ||
    code === 'auth/invalid-continue-uri' ||
    code === 'auth/missing-continue-uri'
  );
}

export const signInWithGoogle = () => signInWithPopup(auth, googleAuthProvider);
export const signOutUser = () => signOut(auth);
export const signInWithEmail = (email: string, password: string) =>
  signInWithEmailAndPassword(auth, email.trim(), password);

export const resendVerification = async (targetUser: User) => {
  const settings = getContinueActionSettings('/verifikasi-email');
  if (settings) {
    try {
      await sendEmailVerification(targetUser, settings);
      return;
    } catch (err) {
      if (!isContinueUriError(err)) throw err;
    }
  }
  await sendEmailVerification(targetUser);
};

export const registerWithEmail = async (fullName: string, email: string, password: string) => {
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (fullName.trim()) {
    await updateProfile(credential.user, { displayName: fullName.trim().slice(0, 120) });
  }
  await resendVerification(credential.user);
  return credential.user;
};

export const sendResetEmail = async (email: string) => {
  const cleanEmail = email.trim();
  const settings = getContinueActionSettings('/login');
  if (settings) {
    try {
      await sendPasswordResetEmail(auth, cleanEmail, settings);
      return;
    } catch (err) {
      if (!isContinueUriError(err)) throw err;
    }
  }
  await sendPasswordResetEmail(auth, cleanEmail);
};

export const changeAccountPassword = async (currentPassword: string, newPassword: string) => {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.email) {
    throw new Error('Sesi pengguna tidak ditemukan. Silakan masuk kembali.');
  }
  const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
  await reauthenticateWithCredential(currentUser, credential);
  await updatePassword(currentUser, newPassword);
};

export const updateUserAuthProfile = async (updates: {
  displayName?: string;
  photoURL?: string | null;
}) => {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Sesi pengguna tidak ditemukan. Silakan masuk kembali.');
  }
  await updateProfile(currentUser, updates);
  await reload(currentUser);
  return auth.currentUser;
};

export const reloadFirebaseUser = async (targetUser: User) => {
  await reload(targetUser);
  return auth.currentUser;
};

export function mapAuthErrorMessage(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email atau password tidak sesuai. Periksa kembali data Anda.';
    case 'auth/invalid-email':
      return 'Format alamat email tidak valid.';
    case 'auth/email-already-in-use':
      return 'Email ini sudah terdaftar. Silakan masuk atau gunakan Lupa password.';
    case 'auth/weak-password':
      return 'Password terlalu lemah. Gunakan minimal 6 karakter.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan. Tunggu beberapa saat lalu coba lagi.';
    case 'auth/popup-closed-by-user':
      return 'Jendela login Google ditutup sebelum selesai.';
    case 'auth/cancelled-popup-request':
      return 'Permintaan login Google dibatalkan.';
    case 'auth/network-request-failed':
      return 'Koneksi internet bermasalah. Periksa jaringan Anda lalu coba lagi.';
    case 'auth/user-disabled':
      return 'Akun ini telah dinonaktifkan oleh pengelola sistem.';
    case 'auth/requires-recent-login':
      return 'Demi keamanan, silakan keluar dan masuk kembali sebelum mengganti kata sandi.';
    case 'auth/user-mismatch':
      return 'Kredensial tidak cocok dengan akun yang sedang aktif.';
    case 'auth/operation-not-allowed':
      return 'Metode login Email/Password belum diaktifkan di Firebase Console. Silakan aktifkan terlebih dahulu atau gunakan Login dengan Google.';
    case 'auth/unauthorized-continue-uri':
    case 'auth/invalid-continue-uri':
      return 'Domain aplikasi belum terdaftar di Authorized Domains Firebase Authentication.';
    default:
      return err instanceof Error && err.message
        ? err.message
        : 'Proses autentikasi gagal. Silakan coba kembali.';
  }
}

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

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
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
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'settings', 'app'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration (client offline).');
      return false;
    }
    // Missing document or rules check still confirms connectivity
    return true;
  }
}
