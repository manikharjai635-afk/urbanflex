import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  type User as FirebaseUser,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import { apiFetch } from '../lib/api.ts';
import type { UserProfile } from '../types.ts';

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  idToken: string | null;
  loading: boolean;
  signingIn: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<UserProfile | null>;
  signOut: () => Promise<void>;
  refreshToken: () => Promise<string | null>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function formatAuthError(err: unknown): string | null {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const message =
    err instanceof Error ? err.message : 'Unable to complete Google sign-in.';

  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    message.includes('popup-closed-by-user') ||
    message.includes('cancelled-popup-request')
  ) {
    return null;
  }
  if (
    code === 'auth/unauthorized-domain' ||
    message.includes('unauthorized-domain')
  ) {
    const host =
      typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `Google sign-in is not authorized for "${host}". Open Firebase Console → Authentication → Settings → Authorized domains and add "${host}".`;
  }
  if (code === 'auth/popup-blocked' || message.includes('popup-blocked')) {
    return 'Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.';
  }
  if (
    code === 'auth/network-request-failed' ||
    message.includes('network-request-failed')
  ) {
    return 'Network error during sign-in. Please check your internet connection and try again.';
  }
  if (
    code === 'auth/operation-not-allowed' ||
    message.includes('operation-not-allowed')
  ) {
    return 'Google Sign-In is disabled in Firebase Console. Enable Google under Authentication → Sign-in method.';
  }
  return message;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [idToken, setIdToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const syncProfile = useCallback(async (user: FirebaseUser) => {
    const token = await user.getIdToken();
    setIdToken(token);
    const data = await apiFetch<{ user: UserProfile }>('/api/auth/me', {}, token);
    setProfile(data.user);
    return data.user;
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          await syncProfile(user);
          setAuthError(null);
        } catch (err) {
          console.error('Failed to sync member profile:', err);
          setAuthError(
            err instanceof Error
              ? `Signed in to Google, but failed to load your store account: ${err.message}`
              : 'Signed in to Google, but failed to load your store account. Please refresh and try again.'
          );
        }
      } else {
        setIdToken(null);
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [syncProfile]);

  const signInWithGoogle = useCallback(async () => {
    if (signingIn) return null;
    setAuthError(null);
    setSigningIn(true);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      try {
        return await syncProfile(cred.user);
      } catch (syncErr) {
        const msg =
          syncErr instanceof Error
            ? `Signed in to Google, but failed to load your store account: ${syncErr.message}`
            : 'Signed in to Google, but failed to load your store account.';
        setAuthError(msg);
        return null;
      }
    } catch (err: unknown) {
      const formatted = formatAuthError(err);
      if (formatted) {
        setAuthError(formatted);
      }
      return null;
    } finally {
      setSigningIn(false);
    }
  }, [syncProfile, signingIn]);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
    setFirebaseUser(null);
    setProfile(null);
    setIdToken(null);
    setAuthError(null);
  }, []);

  const refreshToken = useCallback(async () => {
    if (!auth.currentUser) return null;
    const token = await auth.currentUser.getIdToken(true);
    setIdToken(token);
    return token;
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    await syncProfile(auth.currentUser);
  }, [syncProfile]);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        idToken,
        loading,
        signingIn,
        authError,
        clearAuthError,
        signInWithGoogle,
        signOut,
        refreshToken,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
