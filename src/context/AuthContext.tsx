import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, Timestamp, updateDoc } from 'firebase/firestore';
import {
  auth,
  changeAccountPassword,
  db,
  detectSignInProvider,
  registerWithEmail,
  reloadFirebaseUser,
  resendVerification,
  sendResetEmail,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  testFirestoreConnection,
  updateUserAuthProfile,
} from '../lib/firebase';
import { ADMIN_BOOTSTRAP_EMAIL } from '../lib/constants';
import type { AuthProviderType, UserAccountStatus, UserProfile } from '../types/gis';

export interface BlockedAccountNotice {
  status: 'suspended' | 'banned';
  reason: string;
  until?: string;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  providerType: AuthProviderType;
  blockedNotice: BlockedAccountNotice | null;
  clearBlockedNotice: () => void;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<User>;
  registerAccount: (fullName: string, email: string, password: string) => Promise<User>;
  resetPassword: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshUserVerification: () => Promise<boolean>;
  updateAccountProfile: (updates: { fullName?: string; photoUrl?: string }) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function isSuspensionActive(status: UserAccountStatus, suspendedUntil?: string): boolean {
  if (status === 'banned') return true;
  if (status !== 'suspended') return false;
  if (!suspendedUntil) return true;
  const endDate = new Date(`${suspendedUntil}T23:59:59`);
  if (Number.isNaN(endDate.getTime())) return true;
  return Date.now() <= endDate.getTime();
}

function toDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [providerType, setProviderType] = useState<AuthProviderType>('unknown');
  const [blockedNotice, setBlockedNotice] = useState<BlockedAccountNotice | null>(null);

  const syncUserState = useCallback(async (nextUser: User | null) => {
    if (!nextUser) {
      setUser(null);
      setProfile(null);
      setIsAdmin(false);
      setProviderType('unknown');
      setAuthReady(true);
      return;
    }

    const detectedProvider = detectSignInProvider(nextUser);
    const isBootstrapAdmin = nextUser.email === ADMIN_BOOTSTRAP_EMAIL;
    const isVerifiedBootstrapAdmin = nextUser.emailVerified && isBootstrapAdmin;

    let adminFlag = isVerifiedBootstrapAdmin;
    try {
      const adminDoc = await getDoc(doc(db, 'admins', nextUser.uid));
      if (adminDoc.exists() && nextUser.emailVerified) {
        adminFlag = true;
      }
    } catch {
      // Admin doc optional if not provisioned
    }

    try {
      const profileRef = doc(db, 'users', nextUser.uid);
      const snap = await getDoc(profileRef);
      if (snap.exists()) {
        const data = snap.data();
        const status: UserAccountStatus =
          data.status === 'banned' ? 'banned' : data.status === 'suspended' ? 'suspended' : 'active';
        const suspendedUntil = typeof data.suspendedUntil === 'string' ? data.suspendedUntil : '';
        const suspendedReason =
          typeof data.suspendedReason === 'string' ? data.suspendedReason : '';

        if (!isBootstrapAdmin && isSuspensionActive(status, suspendedUntil)) {
          setBlockedNotice({
            status: status === 'banned' ? 'banned' : 'suspended',
            reason: suspendedReason,
            until: suspendedUntil || undefined,
          });
          await signOutUser();
          setUser(null);
          setProfile(null);
          setIsAdmin(false);
          setProviderType('unknown');
          setAuthReady(true);
          return;
        }

        const photoUrl =
          typeof data.photoUrl === 'string' && data.photoUrl.trim()
            ? data.photoUrl.trim()
            : nextUser.photoURL || '';

        if (nextUser.emailVerified) {
          const patch: Record<string, unknown> = {
            email: (nextUser.email || '').slice(0, 160),
            provider: detectedProvider,
            emailVerified: nextUser.emailVerified,
            lastLoginAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (!data.photoUrl && nextUser.photoURL && nextUser.photoURL.startsWith('https://')) {
            patch.photoUrl = nextUser.photoURL.slice(0, 1200);
          }
          await updateDoc(profileRef, patch).catch(() => undefined);
        }

        setBlockedNotice(null);
        setUser(nextUser);
        setProviderType(detectedProvider);
        setProfile({
          uid: nextUser.uid,
          fullName: String(data.fullName ?? nextUser.displayName ?? 'Pengguna'),
          email: nextUser.email || (typeof data.email === 'string' ? data.email : ''),
          photoUrl,
          provider: detectedProvider,
          emailVerified: nextUser.emailVerified,
          role: adminFlag ? 'admin' : 'user',
          status,
          suspendedReason,
          suspendedUntil,
          lastLoginAt: toDate(data.lastLoginAt),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        });
      } else if (nextUser.emailVerified) {
        const fullName = (
          nextUser.displayName ||
          nextUser.email?.split('@')[0] ||
          'Pengguna'
        ).slice(0, 120);
        const safePhoto =
          nextUser.photoURL && nextUser.photoURL.startsWith('https://')
            ? nextUser.photoURL.slice(0, 1200)
            : '';

        await setDoc(profileRef, {
          uid: nextUser.uid,
          fullName,
          email: (nextUser.email || '').slice(0, 160),
          photoUrl: safePhoto,
          provider: detectedProvider,
          emailVerified: true,
          role: 'user',
          status: 'active',
          lastLoginAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        setBlockedNotice(null);
        setUser(nextUser);
        setProviderType(detectedProvider);
        setProfile({
          uid: nextUser.uid,
          fullName,
          email: nextUser.email || '',
          photoUrl: safePhoto,
          provider: detectedProvider,
          emailVerified: true,
          role: adminFlag ? 'admin' : 'user',
          status: 'active',
          lastLoginAt: new Date(),
          createdAt: new Date(),
        });
      } else {
        setBlockedNotice(null);
        setUser(nextUser);
        setProviderType(detectedProvider);
        setProfile({
          uid: nextUser.uid,
          fullName: nextUser.displayName || nextUser.email?.split('@')[0] || 'Pengguna',
          email: nextUser.email || '',
          photoUrl: nextUser.photoURL || '',
          provider: detectedProvider,
          emailVerified: false,
          role: 'user',
          status: 'active',
        });
      }
    } catch (err) {
      console.warn('Profil pengguna gagal disinkronkan:', err);
      setUser(nextUser);
      setProviderType(detectedProvider);
      setProfile({
        uid: nextUser.uid,
        fullName: nextUser.displayName || 'Pengguna',
        email: nextUser.email || '',
        photoUrl: nextUser.photoURL || '',
        provider: detectedProvider,
        emailVerified: nextUser.emailVerified,
        role: adminFlag ? 'admin' : 'user',
        status: 'active',
      });
    }

    setIsAdmin(adminFlag);
    setAuthReady(true);
  }, []);

  useEffect(() => {
    void testFirestoreConnection();

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      void syncUserState(nextUser);
    });

    return () => unsubscribe();
  }, [syncUserState]);

  const clearBlockedNotice = () => setBlockedNotice(null);

  const loginWithGoogle = async () => {
    setBlockedNotice(null);
    await signInWithGoogle();
  };

  const loginWithEmail = async (email: string, password: string) => {
    setBlockedNotice(null);
    const credential = await signInWithEmail(email, password);
    await syncUserState(credential.user);
    return credential.user;
  };

  const registerAccount = async (fullName: string, email: string, password: string) => {
    setBlockedNotice(null);
    const nextUser = await registerWithEmail(fullName, email, password);
    await syncUserState(nextUser);
    return nextUser;
  };

  const resetPassword = async (email: string) => {
    await sendResetEmail(email);
  };

  const resendVerificationEmail = async () => {
    if (!auth.currentUser) {
      throw new Error('Tidak ada sesi pengguna yang aktif. Silakan masuk kembali.');
    }
    await resendVerification(auth.currentUser);
  };

  const refreshUserVerification = async () => {
    if (!auth.currentUser) return false;
    const reloaded = await reloadFirebaseUser(auth.currentUser);
    if (reloaded) {
      await syncUserState(reloaded);
      return reloaded.emailVerified;
    }
    return false;
  };

  const updateAccountProfile = async (updates: { fullName?: string; photoUrl?: string }) => {
    if (!auth.currentUser) {
      throw new Error('Sesi pengguna tidak aktif.');
    }
    const authPayload: { displayName?: string; photoURL?: string | null } = {};
    const fsPayload: Record<string, unknown> = { updatedAt: serverTimestamp() };

    if (updates.fullName !== undefined) {
      const cleanName = updates.fullName.trim().slice(0, 120);
      authPayload.displayName = cleanName;
      fsPayload.fullName = cleanName;
    }
    if (updates.photoUrl !== undefined) {
      const cleanUrl = updates.photoUrl.trim().slice(0, 1200);
      authPayload.photoURL = cleanUrl || null;
      fsPayload.photoUrl = cleanUrl;
    }

    const updatedAuthUser = await updateUserAuthProfile(authPayload);
    if (auth.currentUser.emailVerified) {
      await updateDoc(doc(db, 'users', auth.currentUser.uid), fsPayload);
    }
    if (updatedAuthUser) {
      setUser(updatedAuthUser);
    }
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            fullName: updates.fullName !== undefined ? updates.fullName.trim() : prev.fullName,
            photoUrl: updates.photoUrl !== undefined ? updates.photoUrl.trim() : prev.photoUrl,
          }
        : prev,
    );
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    await changeAccountPassword(currentPassword, newPassword);
  };

  const logout = async () => {
    setBlockedNotice(null);
    await signOutUser();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        isAdmin,
        providerType,
        blockedNotice,
        clearBlockedNotice,
        loginWithGoogle,
        loginWithEmail,
        registerAccount,
        resetPassword,
        resendVerificationEmail,
        refreshUserVerification,
        updateAccountProfile,
        changePassword,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  return ctx;
}
