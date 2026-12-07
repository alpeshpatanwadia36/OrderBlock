import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { doc, onSnapshot, Timestamp } from 'firebase/firestore';
import {
  ALLOWED_USERS_COLLECTION,
  auth,
  db,
  emailToDocId,
  googleProvider,
  handleFirestoreError,
  normalizeEmail,
  OperationType,
  PRIMARY_ADMIN_EMAIL,
} from '../lib/firebase';

export type AccessRole = 'admin' | 'basic' | 'unauthorized';

export interface AllowedUserRecord {
  id: string;
  email: string;
  displayName: string;
  role: 'admin' | 'basic';
  status: 'active' | 'revoked';
  addedByUid: string;
  addedByEmail: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  accessLoading: boolean;
  role: AccessRole;
  isAdmin: boolean;
  isPrimaryAdmin: boolean;
  isAuthorized: boolean;
  memberRecord: AllowedUserRecord | null;
  authError: string | null;
  signingIn: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [accessLoading, setAccessLoading] = useState(true);
  const [role, setRole] = useState<AccessRole>('unauthorized');
  const [memberRecord, setMemberRecord] = useState<AllowedUserRecord | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setRole('unauthorized');
        setMemberRecord(null);
        setAccessLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  const userUid = user?.uid ?? null;
  const userEmail = user?.email ? normalizeEmail(user.email) : null;
  const userEmailVerified = Boolean(user?.emailVerified);

  useEffect(() => {
    if (!authReady) return;
    if (!userUid || !userEmail || !userEmailVerified) {
      setRole('unauthorized');
      setMemberRecord(null);
      setAccessLoading(false);
      return;
    }

    if (userEmail === PRIMARY_ADMIN_EMAIL) {
      setRole('admin');
      setMemberRecord(null);
      setAccessLoading(false);
      return;
    }

    setAccessLoading(true);
    const docId = emailToDocId(userEmail);
    const path = `${ALLOWED_USERS_COLLECTION}/${docId}`;
    const memberRef = doc(db, ALLOWED_USERS_COLLECTION, docId);

    const unsubscribe = onSnapshot(
      memberRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Omit<AllowedUserRecord, 'id'>;
          const record: AllowedUserRecord = { id: snap.id, ...data };
          setMemberRecord(record);
          if (record.status === 'active' && (record.role === 'admin' || record.role === 'basic')) {
            setRole(record.role);
          } else {
            setRole('unauthorized');
          }
        } else {
          setMemberRecord(null);
          setRole('unauthorized');
        }
        setAccessLoading(false);
      },
      (error) => {
        setAccessLoading(false);
        setRole('unauthorized');
        handleFirestoreError(error, OperationType.GET, path);
      }
    );

    return unsubscribe;
  }, [authReady, userUid, userEmail, userEmailVerified]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(null);
      } else if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        setAuthError(
          `Domain "${host}" is not yet added to Firebase Authorized Domains. Add it in Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Sign-in popup was blocked by your browser. Please allow popups for this site and try again.');
      } else {
        setAuthError('Google sign-in failed. Please try again with a verified Gmail account.');
      }
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  const isPrimaryAdmin = Boolean(userEmail && userEmailVerified && userEmail === PRIMARY_ADMIN_EMAIL);
  const isAdmin = role === 'admin';
  const isAuthorized = role === 'admin' || role === 'basic';

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        accessLoading,
        role,
        isAdmin,
        isPrimaryAdmin,
        isAuthorized,
        memberRecord,
        authError,
        signingIn,
        signInWithGoogle,
        signOutUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
